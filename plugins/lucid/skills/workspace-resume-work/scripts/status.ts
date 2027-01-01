// generated-from: shared/scripts/status.ts by `harness vendor`. Edit the source, then run `harness vendor`.
// Counts where a Mission stands, for the status line of a reply and for the Mission pane, so that the two cannot differ.
// Pure: it takes the text of the files, and reads, starts and changes nothing.

export type File = { name: string, text: string }
type Known = File & { status: string }
export type Status = { phase: string, own: string[], checks: { text: string, isPassed: boolean }[], finish: string, waits: string[], waiting: string }

export const FORM = /^---\n([\s\S]*?\n)---\n/
/** A line at the top of a file. */
export const field = (text: string, name: string) => new RegExp(`^${name}: (.*)$`, 'm').exec(FORM.exec(text.replaceAll('\r\n', '\n'))?.[1] ?? '')?.[1]?.trim()
export const isEnded = (status: string) => status === 'done' || status === 'dropped'

/** The files in the order of their names, which are those of the flat layout, whichever one the Mission has. */
export const filesFrom = (given: File[]): Known[] => given.map(({ name, text: raw }) => {
  const text = raw.replaceAll('\r\n', '\n')
  return { name: name.replace(/^(?:research|planning|building)\//, ''), text, status: field(text, 'status') ?? 'open' }
}).sort((a, b) => a.name < b.name ? -1 : 1)
export const mainOf = (files: Known[]) => files.find(one => one.name === 'mission.md')
export const ticketsOf = (files: Known[], folder: string) => files.filter(one => one.name.startsWith(`${folder}/`) && /\/\d.*\.md$/.test(one.name) && one.status !== 'dropped')

/** The log of an exploration or an older expedition: an open one first, and then the one with the latest work. */
export const logOf = (files: Known[]) => files.filter(one => /^(?:exploration|expedition)-/.test(one.name)).sort((a, b) =>
  Number(isEnded(a.status)) - Number(isEnded(b.status)) || (field(b.text, 'updated') ?? '').localeCompare(field(a.text, 'updated') ?? '') || b.name.localeCompare(a.name))[0]
export const isOld = (log: File) => log.name.startsWith('expedition-')

const linesOf = (text: string) => text.split('\n').map(line => line.trim())
/** What follows each of these line starts. */
export const tagged = (text: string, ...tags: string[]) => linesOf(text).flatMap(line => {
  const tag = tags.find(one => line.startsWith(`${one}: `))
  return tag === undefined ? [] : [line.slice(tag.length + 2).trim()]
})
const isHeld = (entry: string) => !/Superseded on \d{4}/.test(entry)
/** The list entries of a part of mission.md that still hold, each with the indented lines below it. */
export const listed = (main: string, heading: string) =>
  [...(main.split(new RegExp(`^## ${heading} *$`, 'm'))[1]?.split(/^## /m)[0] ?? '').matchAll(/^- (.*(?:\n[ \t]+\S.*)*)/gm)]
    .map(one => one[1]!.replace(/\s*\n\s*/g, ' ').trim()).filter(isHeld)
/** The entries of a plan with this word that still hold. An entry goes on in the indented lines below it, up to the next entry. */
export const entriesOf = (plan: string, word: string) =>
  [...plan.matchAll(new RegExp(`^ *- (?:\\d{4}-\\d{2}-\\d{2}: )?${word}: (.*(?:\\n[ \\t]+(?!- (?:\\d{4}|[A-Z][a-z]+: ))\\S.*)*)`, 'gm'))]
    .map(one => one[1]!.replace(/\s*\n\s*/g, ' ').trim()).filter(isHeld)

/** The questions of a log that no later line closes. Such a line names its question first. In an older log, a candidate can be offered again. */
export function openQuestions(log: string): string[] {
  let open: string[] = []
  for (const line of linesOf(log)) {
    const [, tag, rest = ''] = /^(Question|Answered|Decision|Assumed|Candidate|Picked|Rejected|Dropped): (.*)$/.exec(line) ?? []
    if (tag === undefined) continue
    if (tag === 'Question' || tag === 'Candidate') { if (!open.includes(rest)) open.push(rest); continue }
    // One question can be the start of another one, and the line then closes the longer.
    const closed = open.filter(one => rest === one || rest.startsWith(`${one},`)).sort((a, b) => b.length - a.length)[0]
    open = open.filter(one => one !== closed)
  }
  return open
}

/** Where an open log of an older expedition stands after its last stage: it waits for a pick, or something in it is half done. The recommendation is the last line of a stage. */
export function stageOf(log: File): { pick?: string, halfway?: string } {
  const all = linesOf(log.text), at = all.findLastIndex(line => /^(?:Stage|Leg): /.test(line))
  if (at < 0) return {}
  const stage = all.slice(at + 1).join('\n'), picked = tagged(stage, 'Picked').at(-1)
  if (picked !== undefined) return { halfway: `The next stage has not begun: ${picked}` }
  const recommended = tagged(stage, 'Recommended').at(-1)?.replace(/, because .*$/, '')
  if (recommended !== undefined) return { pick: `Pick the next question. Recommended: ${recommended}` }
  return { halfway: `Stage ${/\d+/.exec(all[at]!)?.[0] ?? ''} is not finished.`.replace('  ', ' ') }
}

export const titleOf = (ticket: File) => {
  const [, slug = '', digits = ''] = /\/((\d+).*)\.md$/.exec(ticket.name) ?? [], title = /^# (.*)$/m.exec(ticket.text)?.[1]?.trim() ?? slug
  return /^\d/.test(title) ? title : `${digits}: ${title}`
}

/** Each answer that the files wait for from the user. Files that wait for the same are one, and mission.md only says again what another file waits for. */
export function waitsOf(files: Known[]): string[] {
  const main = mainOf(files), log = logOf(files), plan = files.find(one => one.name === 'plan.md')
  if (main === undefined || isEnded(main.status)) return []
  const stage = log !== undefined && !isEnded(log.status) ? stageOf(log) : {}
  const isTurn = (one: Known) => !isEnded(one.status) && field(one.text, 'waits-for') === 'you'
  const asked = files.filter(one => one !== main && isTurn(one)).flatMap(one => {
    const next = field(one.text, 'next') ?? one.name
    if (one === log && stage.pick !== undefined) return []
    if (/^(?:decisions|tickets)\//.test(one.name)) return [`${titleOf(one)}: ${next}`]
    // A plan asks several questions at once.
    const open = one === plan ? entriesOf(one.text, 'Open') : []
    return open.length > 0 ? open : [next]
  })
  const all = [...new Set([...(stage.pick === undefined ? [] : [stage.pick]), ...asked])]
  // A pick can stand in the log alone, so a stage that went on since then has ended the wait of mission.md.
  const isOver = stage.halfway !== undefined && (field(main.text, 'updated') ?? '') <= (field(log!.text, 'updated') ?? '')
  return all.length === 0 && !isOver && isTurn(main) ? [field(main.text, 'next') ?? 'an answer'] : all
}

/** The sentences of a text, without its marks, so that only whole ones are compared. */
const plain = (text: string) => `|${text.toLowerCase().split(/[.!?](?=\s|$)|\n/).map(one => one.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()).filter(Boolean).join('|')}|`
/** The decisions that are made. One that a ticket of a map settled can stand in plan.md too: its entry names the ticket, or the result of the ticket holds its sentence. Each ticket takes the place of one entry at most. */
function madeOf(plan: string, tickets: Known[]): number {
  const closed = tickets.filter(one => one.status === 'done')
  const all = entriesOf(plan, 'Decided').map(entry => ({ entry, words: plain(entry.split(/\.? (?:Why|Rejected): /)[0]!), hasReason: / Why: /.test(entry) }))
  // A summary says a decision again, without its reason.
  const left = all.filter((one, at) => !all.some((other, i) => i !== at && other.words === one.words && !one.hasReason && (other.hasReason || i < at)))
  for (const { name, text } of closed) {
    const result = plain(text.split(/^## Result *$/m)[1] ?? ''), named = left.findIndex(one => one.entry.includes(`${name})`))
    const at = named >= 0 ? named : left.findIndex(({ words }) => words.split(' ').length > 2 && result.includes(words))
    if (at >= 0) left.splice(at, 1)
  }
  return closed.length + left.length
}

/** What is still to decide: the questions of the plan, and the open tickets of a map. It is never too low. */
export const undecidedOf = (files: Known[]) => [
  ...entriesOf(files.find(one => one.name === 'plan.md')?.text ?? '', 'Open'),
  ...ticketsOf(files, 'decisions').filter(one => one.status !== 'done').map(titleOf),
]

const many = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

/** Where a phase stands. Without a Mission, the one reply that a dream can give is a question. */
export function statusOf(files: Known[], phase: string): Status {
  const main = mainOf(files), log = logOf(files), tickets = ticketsOf(files, 'tickets')
  const own = ({
    Explore: () => {
      const count = tagged(log?.text ?? '', 'Round').filter(one => /^\d/.test(one)).length, stage = log && isOld(log) ? /\d+/.exec(tagged(log.text, 'Stage', 'Leg').at(-1) ?? '')?.[0] : undefined
      return [stage !== undefined ? `stage ${stage}` : count === 0 ? 'no round yet' : `round ${count} of at most 3`, `${many(openQuestions(log?.text ?? '').length, 'question')} open`]
    },
    Plan: () => [`${many(madeOf(files.find(one => one.name === 'plan.md')?.text ?? '', ticketsOf(files, 'decisions')), 'decision')} made, ${undecidedOf(files).length} open`],
    Build: () => {
      const was = Number(field(main?.text ?? '', 'tickets') ?? tickets.length)
      return [tickets.length === 0 ? 'no tickets' : `${tickets.filter(one => one.status === 'done').length} of ${many(tickets.length, 'ticket')}${was === tickets.length ? '' : ` (was ${was})`}`]
    },
  } as Record<string, () => string[]>)[phase]?.() ?? []
  const checks = listed(main?.text ?? '', 'Finish line').flatMap(line => {
    const [, mark, text = ''] = /^\[([ xX])\] (.*)$/.exec(line) ?? []
    return mark === undefined ? [] : [mark === ' ' ? { text, isPassed: false } : { text: text.replace(/\.? \d{4}-\d{2}-\d{2}: .*$/, ''), isPassed: true }]
  })
  const waits = main === undefined && phase === 'Dream' ? ['an answer'] : waitsOf(files)
  return {
    phase, own, checks, waits,
    finish: checks.length === 0 ? 'not agreed yet' : `${checks.filter(one => one.isPassed).length} of ${checks.length} checks pass`,
    waiting: waits.length === 0 ? 'nothing' : many(waits.length, 'answer'),
  }
}

export function statusLine(files: Known[], phase: string): string {
  const { own, finish, waiting } = statusOf(files, phase)
  return [phase, ...own, `finish line: ${finish}`, `waiting for you: ${waiting}`].join(' · ')
}
