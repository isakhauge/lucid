// Reads the files of a Mission into the parts that the Mission pane shows, and finds the Mission files that a tool call names.
// Pure: no calls to Claude Code, so Bun can test it. It reads text and changes nothing.

export type File = { name: string; text: string }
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
export const placesOf = (main: string) => field(main.match(/^---\r?\n[\s\S]*?\n---/)?.[0] ?? '', 'layout') === '2'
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

const field = (text: string, name: string) =>
  text.match(new RegExp(`^${name}: (.*)$`, 'm'))?.[1]?.trim()

const tagged = (text: string, ...tags: string[]) => lines(text).flatMap(line => {
  const tag = tags.find(t => line.startsWith(`${t}: `))
  return tag === undefined ? [] : [line.slice(tag.length + 2).trim()]
})

// The open questions of a log. A closing line names its question first: `Answered: <q>, <answer>`, or in the log of an older
// expedition `Rejected: <q>, because ...`, where a later stage can offer the same candidate again.
function unanswered(log: string): string[] {
  let open: string[] = []
  for (const line of lines(log)) {
    const [, tag, rest = ''] = line.match(/^(Question|Answered|Decision|Assumed|Candidate|Picked|Rejected|Dropped): (.*)$/) ?? []
    if (tag === undefined) continue
    if (tag !== 'Question' && tag !== 'Candidate') open = open.filter(c => rest !== c && !rest.startsWith(`${c},`))
    else if (!open.includes(rest)) open.push(rest)
  }
  return open
}

const PICK = 'Your turn: pick the next question.'

// Where an open log of an older expedition stands after its last stage: it waits for the user's pick, or something in it is half done.
// The recommendation is the last line of a stage, so a stage without it still runs or was cut off.
function stageState(log: string): { turn: string[]; halfway: string[] } {
  const all = lines(log)
  const at = all.findLastIndex(line => /^(?:Stage|Leg): /.test(line))
  if (at < 0) return { turn: [], halfway: [] }
  const stage = all.slice(at + 1).join('\n')
  const picked = tagged(stage, 'Picked').at(-1)
  if (picked !== undefined) return { turn: [], halfway: [`The next stage has not begun: ${picked}`] }
  const recommended = tagged(stage, 'Recommended').at(-1)?.replace(/, because .*$/, '')
  if (recommended !== undefined) return { turn: [PICK, `Recommended: ${recommended}`], halfway: [] }
  return { turn: [], halfway: [`Stage ${all[at]?.match(/\d+/)?.[0] ?? ''} is not finished.`.replace('  ', ' ')] }
}

// `- <date>: Open: <question>`, until the entry, or an indented line under it, says that it is superseded.
const questions = (plan: string) =>
  [...plan.matchAll(/^ *- (?:\d{4}-\d{2}-\d{2}: )?Open: (.*(?:\n[ \t]+(?!- \d{4})\S.*)*)/gm)]
    .map(entry => entry[1] ?? '')
    .filter(entry => !/Superseded on \d{4}/.test(entry))
    .map(entry => entry.replace(/\s*\n\s*/g, ' ').trim())

const conditions = (dream: string) => lines(dream)
  .filter(line => /^\d+\. .*Unchecked\.?$/.test(line))
  .map(line => line.replace(/^\d+\. /, '').replace(/\s*Unchecked\.?$/, ''))

const TICKET = /^(decisions|tickets)\/((\d+)[^/]*)\.md$/

const numbers = (text = '') => (text.match(/\d+/g) ?? []).map(Number)

// Only the opening lines say it, and only of a file that is open.
const waitsForUser = (text: string) => {
  const head = text.match(/^---\r?\n[\s\S]*?\n---/)?.[0] ?? ''
  return field(head, 'waits-for') === 'you' && !/^(?:done|dropped)$/.test(field(head, 'status') ?? '')
}

// What comes next by the Tickets, as the ticket file rule says: closing one does not change mission.md.
// A Ticket is named by its path in the Mission, and its claim is an entry beside it that ends in `.claim`.
function ticketSteps(files: File[]): { turn: string[]; work: string[]; ready: string[]; isClosed: boolean; isStuck: boolean } {
  const claimed = new Set(files.map(f => f.name).filter(name => name.endsWith('.claim')))
  const all = files.flatMap(f => {
    const [, folder, slug, digits] = f.name.match(TICKET) ?? []
    if (folder === undefined || digits === undefined) return []
    const title = f.text.match(/^# (.*)$/m)?.[1]?.trim() ?? slug ?? ''
    return [{
      folder, number: Number(digits),
      title: /^\d/.test(title) ? title : `${digits}: ${title}`,
      next: field(f.text, 'next'),
      isOpen: !/^(?:done|dropped)$/.test(field(f.text, 'status') ?? ''),
      isClaimed: claimed.has(`${folder}/${slug}.claim`),
      isTurn: waitsForUser(f.text),
      blockers: numbers(field(f.text, 'blocked-by')),
    }]
  }).sort((a, b) => a.folder.localeCompare(b.folder) || a.number - b.number)
  const open = all.filter(t => t.isOpen)
  const ready = open.find(t => !t.isClaimed && !t.isTurn
    && t.blockers.every(n => all.some(b => b.folder === t.folder && b.number === n && !b.isOpen)))
  return {
    turn: open.filter(t => t.isTurn).map(t => `Your turn: ${t.title}${t.next ? `: ${t.next}` : ''}`),
    work: open.filter(t => t.isClaimed && !t.isTurn).map(t => `In work: ${t.title}`),
    ready: ready ? [`Ready: ${ready.title}`] : [],
    isClosed: all.length > 0 && open.length === 0,
    isStuck: open.length > 0,
  }
}

// The same order as in `workspace-resume-work`: what waits for the user, what is half done, the ready Ticket, and
// without any of them the next step that a file names.
function nextStep(files: File[], main: File, log?: File): string[] {
  const status = field(main.text, 'status')
  // The user gave the goal up, so a Ticket or a stage that is still open is no next step.
  if (status === 'dropped') return ['You gave up this Mission. Its files are still there.']
  if (status === 'done') return ['Finished.']
  const isLogDone = log !== undefined && field(log.text, 'status') === 'done'
  const stage = log && !isLogDone ? stageState(log.text) : { turn: [], halfway: [] }
  const tickets = ticketSteps(files)
  const asked = files.filter(f => f !== main && !TICKET.test(f.name) && !(f === log && stage.turn.length > 0) && waitsForUser(f.text))
    .map(f => `Your turn: ${field(f.text, 'next') ?? f.name}`)
  const turn = [...stage.turn, ...new Set(asked), ...tickets.turn]
  // A save writes the line in the file and in mission.md, so that one is most often the same again.
  // A pick can stand in the log alone, so a stage that goes on since then has ended that wait.
  const isOver = stage.halfway.length > 0 && (field(main.text, 'updated') ?? '') <= (field(log?.text ?? '', 'updated') ?? '')
  if (turn.length === 0 && !isOver && waitsForUser(main.text)) turn.push(`Your turn: ${field(main.text, 'next')}`)
  const steps = [...turn, ...stage.halfway, ...tickets.work, ...tickets.ready]
  const over = isLogDone ? [`The ${log.name.startsWith('expedition-') ? 'expedition' : 'exploration'} is finished.`] : []
  if (steps.length > 0) return [...over, ...steps]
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

// A part that has no source in the files is left out.
export function readMission(given: File[]): Part[] | undefined {
  // By the names of the flat layout, whichever one the Mission has.
  const files = given.map(f => ({ ...f, name: f.name.replace(/^(?:research|planning|building)\//, '') }))
  const main = files.find(f => f.name === 'mission.md')
  if (main === undefined) return undefined
  const isOpen = (f: File) => field(f.text, 'status') === 'open'
  const log = files.filter(f => /^(?:exploration|expedition)-/.test(f.name))
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || (field(b.text, 'updated') ?? '').localeCompare(field(a.text, 'updated') ?? ''))[0]
  const dream = files.find(f => f.name.startsWith('dream-') && /^\s*## What would have to be true/m.test(f.text))
  const plan = files.find(f => f.name === 'plan.md')

  const parts: Part[] = []
  const add = (title: string, text?: string) => { if (text) parts.push({ title, body: [text] }) }
  const heading = main.text.match(/^# (.*)$/m)?.[1]?.trim()
  // Logs from before Lucid called it a stage have `Leg:`.
  const stage = log && tagged(log.text, 'Stage', 'Leg').at(-1)
  const round = log && tagged(log.text, 'Round').length

  // The goal of a Mission can change, and the log keeps the old one.
  add('Goal', heading ?? (log && tagged(log.text, 'Goal')[0]))
  if (field(main.text, 'status') !== 'dropped') {
    add('Stage', stage)
    if (round) add('Round', `${round} of at most 3`)
  }
  const next = nextStep(files, main, log)
  if (next.length > 0) parts.push({ title: 'Next step', body: next })
  if (log ?? dream ?? plan) {
    const open = [
      ...(log ? unanswered(log.text) : dream ? conditions(dream.text) : []),
      ...(plan ? questions(plan.text) : []),
    ]
    const isEnded = /^(?:done|dropped)$/.test(field(main.text, 'status') ?? '')
    if (!isEnded || open.length > 0) parts.push({ title: `${isEnded ? 'Left open' : 'Open questions'} (${open.length})`, body: open })
  }
  if (log) add('Latest evidence', tagged(log.text, 'Evidence').at(-1))
  else add('Latest log entry', main.text.split('## Log')[1]?.match(/^- .*$/gm)?.at(-1)?.slice(2).trim().replace(/^(\S+): Dropped\b/, '$1: Given up'))
  const sessions = sessionsOf(main.text)
  if (sessions.length > 0) parts.push({ title: `Sessions (${sessions.length})`, body: sessions.slice(-3) })
  return parts
}
