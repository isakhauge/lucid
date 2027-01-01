// Reads the files of a Mission into the parts that the Mission pane shows, and finds the Mission files that a tool call names.
// Pure: no calls to Claude Code, so Bun can test it. It reads text and changes nothing. What the status line of a reply says
// too is counted by the same code, in `status.ts` of the skill that saves.

import {
  field, filesFrom, isEnded, isOld, listed, logOf, mainOf, openQuestions, stageOf, statusLine, statusOf, tagged, titleOf, undecidedOf, type File,
} from '../skills/workspace-save-result/scripts/status'

export type Part = { title: string; body: string[] }
export type Named = { folder: string; name: string }

const HOME = /\$(?:HOME\b|\{HOME\})/g

// The words of a shell command whose value is known without running it: a glob or another variable is left out.
function words(command: string, home?: string): string[] {
  const found: string[] = []
  let word = ''
  let isKnown = true
  const add = (text: string) => {
    if (/[*?[\]{}$`]/.test(home === undefined ? text : text.replace(HOME, ''))) isKnown = false
    word += text.replace(HOME, () => home ?? '')
  }
  const end = () => {
    if (word !== '' && isKnown) found.push(word)
    word = ''
    isKnown = true
  }
  // What follows the line of a heredoc is content.
  const line = command.replace(/((?<!<)<<(?!<)[^\n]*)\n[\s\S]*$/, '$1')
  for (const [, single, double, escaped, gap, bare] of line.matchAll(
    /'([^']*)'|"((?:\\[\s\S]|[^"\\])*)"|\\([\s\S])|([\s;|&()<>]+)|([^\s;|&()<>'"\\]+)/g,
  )) {
    if (single !== undefined) word += single
    else if (double !== undefined) add(double.replace(/\\(["\\])/g, '$1'))
    else if (escaped !== undefined) word += escaped
    else if (gap !== undefined) end()
    else if (bare !== undefined) add(word === '' ? bare.replace(/^~(?=\/)/, '$HOME') : bare)
  }
  end()
  return found
}

// The folders of a Mission that the pane reads, by its mission.md. One without `layout: 2` is flat.
export const placesOf = (main: string) => field(main, 'layout') === '2'
  ? ['', 'research/', 'planning/', 'planning/decisions/', 'building/', 'building/tickets/', 'artifacts/']
  : ['', 'decisions/', 'tickets/', 'artifacts/']

// The folders inside a Mission whose files belong to it, in both layouts.
const INSIDE = /\/(?:(?:research\/)?(?:sources|reports)|(?:planning\/)?decisions|(?:building\/)?tickets|research|planning|building|artifacts|handoffs)$/

// The `.md` files that a tool call names by a full path, each with a folder that is a Mission if it holds a mission.md.
// A file in `research/` has two such folders, because an old Mission can have that name.
export function missionFiles(input: { file_path?: unknown; command?: unknown }, home?: string): Named[] {
  const at = home?.replaceAll('\\', '/')
  const paths = typeof input.file_path === 'string'
    ? [/^[A-Za-z]:\\/.test(input.file_path) ? input.file_path.replaceAll('\\', '/') : input.file_path]
    : typeof input.command === 'string' ? words(input.command, at) : []
  return paths.flatMap(path => {
    const [, folder, name] = path.match(/^((?:\/|[A-Za-z]:\/).*)\/([^/]+\.md)$/) ?? []
    if (folder === undefined || name === undefined) return []
    return [...new Set([folder, folder.replace(INSIDE, '')])].map(one => ({ folder: one, name }))
  })
}

const lines = (text: string) => text.split('\n').map(line => line.trim())

const conditions = (dream: string) => lines(dream)
  .filter(line => /^\d+\. .*Unchecked\.?$/.test(line))
  .map(line => line.replace(/^\d+\. /, '').replace(/\s*Unchecked\.?$/, ''))

const TICKET = /^(decisions|tickets)\/((\d+)[^/]*)\.md$/

const numbers = (text = '') => (text.match(/\d+/g) ?? []).map(Number)

// What comes next by the Tickets, as the ticket file rule says: closing one does not change mission.md.
// A Ticket is named by its path in the Mission, and its claim is an entry beside it that ends in `.claim`.
function ticketSteps(files: File[]): { work: string[]; ready: string[]; isClosed: boolean; isStuck: boolean } {
  const claimed = new Set(files.map(f => f.name).filter(name => name.endsWith('.claim')))
  const all = files.flatMap(f => {
    const [, folder, slug, digits] = f.name.match(TICKET) ?? []
    if (folder === undefined || digits === undefined) return []
    return [{
      folder, number: Number(digits),
      title: titleOf(f),
      isOpen: !isEnded(field(f.text, 'status') ?? ''),
      isClaimed: claimed.has(`${folder}/${slug}.claim`),
      isTurn: field(f.text, 'waits-for') === 'you',
      blockers: numbers(field(f.text, 'blocked-by')),
    }]
  }).sort((a, b) => a.folder.localeCompare(b.folder) || a.number - b.number)
  const open = all.filter(t => t.isOpen)
  const ready = open.find(t => !t.isClaimed && !t.isTurn
    && t.blockers.every(n => all.some(b => b.folder === t.folder && b.number === n && !b.isOpen)))
  return {
    work: open.filter(t => t.isClaimed && !t.isTurn).map(t => `In work: ${t.title}`),
    ready: ready ? [`Ready: ${ready.title}`] : [],
    isClosed: all.length > 0 && open.length === 0,
    isStuck: open.length > 0,
  }
}

// After what waits for the user, the order of `workspace-resume-work`: what is half done, the ready Ticket, and without any of
// them the next step that a file names.
function nextStep(files: File[], main: File, log: File | undefined, isWaiting: boolean): string[] {
  const isLogDone = log !== undefined && field(log.text, 'status') === 'done'
  const halfway = log && !isLogDone ? stageOf(log).halfway : undefined
  const tickets = ticketSteps(files)
  const steps = [...(halfway === undefined ? [] : [halfway]), ...tickets.work, ...tickets.ready]
  const over = isLogDone ? [`The ${isOld(log) ? 'expedition' : 'exploration'} is finished.`] : []
  if (steps.length > 0 || isWaiting) return [...over, ...steps]
  if (tickets.isStuck) return [...over, 'No open Ticket is ready.']
  const next = field((isLogDone ? main : log ?? main).text, 'next')
  return [
    ...over, ...(tickets.isClosed ? ['Every Ticket is closed.'] : []),
    // The `next` of mission.md that names a Ticket is from before they were closed.
    ...(tickets.isClosed && /\bticket/i.test(next ?? '') ? ['Check whether the goal is reached.'] : next && next !== 'none' ? [next] : []),
  ]
}

// The sessions that a script listed in a mission.md, each as `<date>: <ID>`, the newest last.
const sessionsOf = (main: string) =>
  (main.split(/^## Sessions\s*$/m)[1]?.split(/^## /m)[0]?.match(/^- .*$/gm) ?? []).map(line => line.slice(2).trim())

// Whether the Mission is open and lists this session.
export const isOpenFor = (main: string, session: string) =>
  field(main, 'status') === 'open' && sessionsOf(main).some(one => one.endsWith(`: ${session}`))

const slashed = (path: string) => {
  const plain = path.replaceAll('\\', '/')
  return /^[A-Za-z]:/.test(plain) ? plain.toLowerCase() : plain
}

// Whether the Mission is open and its "Repos" name this folder or one around it, as a repo or as a worktree.
export function namesFolder(main: string, folder: string): boolean {
  if (field(main, 'status') !== 'open') return false
  const at = slashed(folder)
  return (main.split(/^## Repos\s*$/m)[1]?.split(/^## /m)[0]?.match(/^- .*$/gm) ?? []).some(line => {
    const [, repo, tree] = line.trim().match(/^- `?(.*?)`?(?:, branch .*?(?:, worktree (.*))?)?$/) ?? []
    return [repo, tree].some(one => one !== undefined && /[\\/]/.test(one) && (at === slashed(one) || at.startsWith(`${slashed(one)}/`)))
  })
}

// The one line for a new session, from the mission.md of each open Mission of its folder.
export function openLine(mains: string[]): string | undefined {
  const latest = mains.toSorted((a, b) => (field(b, 'updated') ?? '').localeCompare(field(a, 'updated') ?? ''))[0]
  if (latest === undefined) return undefined
  const goal = latest.match(/^# (.*)$/m)?.[1]?.trim() ?? ''
  const short = goal.length > 100 ? `${goal.slice(0, 99).trimEnd()}…` : goal
  return `Lucid has ${mains.length} open ${mains.length === 1 ? 'Mission for this folder,' : 'Missions for this folder, the latest'} with the goal "${short}". `
    + `If the user wants to go on with earlier work, use lucid:workspace. Otherwise do not mention ${mains.length === 1 ? 'it' : 'them'}.`
}

// The phase that the script kept. A Mission from before that has none, and only a log of rounds or stages still says it.
const phaseOf = (main: File, log?: File) => field(main.text, 'phase') ?? (log && !isEnded(field(log.text, 'status') ?? '') ? 'Explore' : undefined)

// The status line for a reply that lacks it, of an open Mission only.
export function lineOf(given: File[], answer: string): string | undefined {
  const files = filesFrom(given), main = mainOf(files), phase = main && phaseOf(main, logOf(files))
  if (main === undefined || phase === undefined || isEnded(main.status) || /finish line: .* · waiting for you: /.test(answer)) return undefined
  return statusLine(files, phase)
}

// A part that has no source in the files is left out.
export function readMission(given: File[]): Part[] | undefined {
  const files = filesFrom(given), main = mainOf(files)
  if (main === undefined) return undefined
  const log = logOf(files), isOver = isEnded(main.status), phase = phaseOf(main, log)
  const dream = files.find(f => f.name.startsWith('dream-') && /^\s*## What would have to be true/m.test(f.text))
  const plan = files.find(f => f.name === 'plan.md')
  const status = statusOf(files, phase ?? '')

  const parts: Part[] = []
  const add = (title: string, body: (string | undefined)[], isShown = body.length > 0) => { if (isShown) parts.push({ title, body: body.filter(one => one !== undefined) }) }
  const list = (all: string[]) => all.map(one => `- ${one}`)
  // The goal of a Mission can change, and the log keeps the old one.
  const goal = main.text.match(/^# (.*)$/m)?.[1]?.trim() ?? (log && tagged(log.text, 'Goal')[0])
  add('Goal', goal ? [goal] : [])
  if (isOver) {
    const isMissed = status.checks.some(one => !one.isPassed)
    add('Ended', [main.status === 'dropped' ? 'You gave up this Mission. Its files are still there.' : isMissed ? 'Closed, but not every check passes.' : 'Finished.'])
  }
  if (phase !== undefined) add(`${isOver ? 'Last phase' : 'Phase'}: ${phase}`, status.own.length > 0 ? [status.own.join(' · ')] : [], true)
  // Logs from before Lucid called it a stage have `Leg:`.
  if (log && isOld(log) && main.status !== 'dropped') add('Stage', tagged(log.text, 'Stage', 'Leg').slice(-1))
  if (!isOver) {
    add(`Waiting for you: ${status.waiting}`, list(status.waits), true)
    add('Next step', nextStep(files, main, log, status.waits.length > 0))
  }

  const word = isOver ? 'Left open' : 'Open questions', questions = log ? openQuestions(log.text) : []
  if (log && (!isOver || questions.length > 0)) add(`${word} (${questions.length})`, list(questions), true)
  const undecided = undecidedOf(files)
  // What waits for the user stands above already.
  if (undecided.some(one => !status.waits.some(wait => wait === one || wait.startsWith(`${one}: `)))) add(`${isOver ? 'Left undecided' : 'Open decisions'} (${undecided.length})`, list(undecided))
  add(`Finish line: ${status.finish}`, status.checks.map(one => `${one.isPassed ? '✓' : '○'} ${one.text}`), status.checks.length > 0 || phase !== undefined)
  const later = listed(main.text, 'Later')
  add(`Later (${later.length})`, list(later))
  const unchecked = log || !dream ? [] : conditions(dream.text)
  add(`Not checked yet (${unchecked.length})`, list(unchecked))
  if (log) add('Latest evidence', tagged(log.text, 'Evidence').slice(-1))
  else add('Latest log entry', listed(main.text, 'Log').slice(-1).map(one => one.replace(/^(\S+): Dropped\b/, '$1: Given up')))
  const sessions = sessionsOf(main.text)
  add(`Sessions (${sessions.length})`, sessions.slice(-3))
  return parts
}
