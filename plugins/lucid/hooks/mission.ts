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
  ? ['', 'research/', 'planning/', 'planning/decisions/', 'building/tickets/']
  : ['', 'decisions/', 'tickets/']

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

// A closing line names its candidate first: `Rejected: <q>, because ...`. A later stage can offer the same candidate again.
function candidates(log: string): string[] {
  let open: string[] = []
  for (const line of lines(log)) {
    const [, tag, rest = ''] = line.match(/^(Candidate|Picked|Rejected|Dropped): (.*)$/) ?? []
    if (tag === undefined) continue
    if (tag !== 'Candidate') open = open.filter(c => rest !== c && !rest.startsWith(`${c},`))
    else if (!open.includes(rest)) open.push(rest)
  }
  return open
}

const PICK = 'Your turn: pick the next question.'

// Whether the last stage has ended with candidates and waits for the user's pick, and what it recommends.
// While a stage runs, the `next` of the log is still that of the stage before, so it says nothing here.
function awaitedPick(log: string): string[] {
  const stage = lines(log).slice(lines(log).findLastIndex(line => /^(?:Stage|Leg): /.test(line)) + 1)
  if (!stage.some(line => line.startsWith('Candidate: ')) || stage.some(line => line.startsWith('Picked: '))) return []
  const recommended = tagged(stage.join('\n'), 'Recommended').at(-1)?.replace(/, because .*$/, '')
  return recommended ? [PICK, `Recommended: ${recommended}`] : [PICK]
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

const CLOSED = 'Every Ticket is closed.'

const numbers = (text = '') => (text.match(/\d+/g) ?? []).map(Number)

// What comes next by the Tickets, as the ticket file rule says: closing one does not change mission.md.
// A Ticket is named by its path in the Mission, and its claim is an entry beside it that ends in `.claim`.
function nextTickets(files: File[]): string[] {
  const claimed = new Set(files.map(f => f.name).filter(name => name.endsWith('.claim')))
  const all = files.flatMap(f => {
    const [, folder, slug, digits] = f.name.match(/^(decisions|tickets)\/((\d+)[^/]*)\.md$/) ?? []
    if (folder === undefined || digits === undefined) return []
    const title = f.text.match(/^# (.*)$/m)?.[1]?.trim() ?? slug ?? ''
    return [{
      folder, number: Number(digits),
      title: /^\d/.test(title) ? title : `${digits}: ${title}`,
      isOpen: !/^(?:done|dropped)$/.test(field(f.text, 'status') ?? ''),
      isClaimed: claimed.has(`${folder}/${slug}.claim`),
      blockers: numbers(field(f.text, 'blocked-by')),
    }]
  }).sort((a, b) => a.folder.localeCompare(b.folder) || a.number - b.number)
  if (all.length === 0) return []
  const open = all.filter(t => t.isOpen)
  if (open.length === 0) return [CLOSED]
  const work = open.filter(t => t.isClaimed).map(t => `In work: ${t.title}`)
  const ready = open.find(t => !t.isClaimed
    && t.blockers.every(n => all.some(b => b.folder === t.folder && b.number === n && !b.isOpen)))
  if (ready !== undefined) return [...work, `Ready: ${ready.title}`]
  return work.length > 0 ? work : ['No open Ticket is ready.']
}

function nextStep(files: File[], main: File, log?: File, stage?: string): string[] {
  const status = field(main.text, 'status')
  // The user gave the goal up, so a Ticket or a stage that is still open is no next step.
  if (status === 'dropped') return ['This Mission is dropped.']
  if (status === 'done') return ['Finished.']
  const isLogDone = log !== undefined && field(log.text, 'status') === 'done'
  if (log && !isLogDone && stage !== undefined) return awaitedPick(log.text)
  const tickets = log && !isLogDone ? [] : nextTickets(files)
  const isOver = tickets.length === 0 || tickets[0] === CLOSED
  const next = field((isLogDone ? main : log ?? main).text, 'next')
  return [
    ...(isLogDone ? ['The expedition is finished.'] : []), ...tickets,
    ...(isOver && next && next !== 'none' ? [next] : []),
  ]
}

// The sessions that a script listed in a mission.md, each as `<date>: <ID>`, the newest last.
const sessionsOf = (main: string) =>
  (main.split(/^## Sessions\s*$/m)[1]?.split(/^## /m)[0]?.match(/^- .*$/gm) ?? []).map(line => line.slice(2).trim())

// Whether the Mission is open and lists this session.
export const isOpenFor = (main: string, session: string) =>
  field(main, 'status') === 'open' && sessionsOf(main).some(one => one.endsWith(`: ${session}`))

// A part that has no source in the files is left out.
export function readMission(given: File[]): Part[] | undefined {
  // By the names of the flat layout, whichever one the Mission has.
  const files = given.map(f => ({ ...f, name: f.name.replace(/^(?:research|planning|building)\//, '') }))
  const main = files.find(f => f.name === 'mission.md')
  if (main === undefined) return undefined
  const log = files.find(f => f.name.startsWith('expedition-') && field(f.text, 'status') === 'open')
    ?? files.find(f => f.name.startsWith('expedition-'))
  const dream = files.find(f => f.name.startsWith('dream-') && /^\s*## What would have to be true/m.test(f.text))
  const plan = files.find(f => f.name === 'plan.md')

  const parts: Part[] = []
  const add = (title: string, text?: string) => { if (text) parts.push({ title, body: [text] }) }
  const heading = main.text.match(/^# (.*)$/m)?.[1]?.trim()
  // Logs from before Lucid called it a stage have `Leg:`.
  const stage = log && tagged(log.text, 'Stage', 'Leg').at(-1)

  add('Goal', (log && tagged(log.text, 'Goal')[0]) ?? heading)
  if (field(main.text, 'status') !== 'dropped') add('Stage', stage)
  const next = nextStep(files, main, log, stage)
  if (next.length > 0) parts.push({ title: 'Next step', body: next })
  if (log ?? dream ?? plan) {
    const open = [
      ...(log ? candidates(log.text) : dream ? conditions(dream.text) : []),
      ...(plan ? questions(plan.text) : []),
    ]
    parts.push({ title: `Open questions (${open.length})`, body: open })
  }
  if (log) add('Latest evidence', tagged(log.text, 'Evidence').at(-1))
  else add('Latest log entry', main.text.split('## Log')[1]?.match(/^- .*$/gm)?.at(-1)?.slice(2).trim())
  const sessions = sessionsOf(main.text)
  if (sessions.length > 0) parts.push({ title: `Sessions (${sessions.length})`, body: sessions.slice(-3) })
  return parts
}
