// Reads the files of a Mission into the four parts that the Mission pane shows.
// Pure: no calls to Claude Code, so Bun can test it. It reads text and changes nothing.

export type File = { name: string; text: string }
export type View = { goal: string; leg: string; open: string[]; evidence: string }

const lines = (text: string) => text.split('\n').map(line => line.trim())

const field = (text: string, name: string) =>
  text.match(new RegExp(`^${name}: (.*)$`, 'm'))?.[1]?.trim() ?? ''

const tagged = (text: string, tag: string) =>
  lines(text).filter(line => line.startsWith(`${tag}: `)).map(line => line.slice(tag.length + 2).trim())

// A closing line names its candidate first: `Rejected: <q>, because ...`.
const closes = (closing: string[], candidate: string) =>
  closing.some(line => line === candidate || line.startsWith(`${candidate},`))

export function readMission(files: File[]): View | undefined {
  const main = files.find(f => f.name === 'mission.md')
  if (main === undefined) return undefined
  const log = files.find(f => f.name.startsWith('expedition-') && field(f.text, 'status') === 'open')
    ?? files.find(f => f.name.startsWith('expedition-'))
  const dream = files.find(f => f.name.startsWith('dream-'))
  const heading = main.text.match(/^# (.*)$/m)?.[1]?.trim() ?? ''

  if (log !== undefined) {
    const closing = ['Picked', 'Rejected', 'Dropped'].flatMap(tag => tagged(log.text, tag))
    const legs = tagged(log.text, 'Leg')
    return {
      goal: tagged(log.text, 'Goal')[0] ?? heading,
      leg: legs.at(-1) ?? `no leg yet, next: ${field(log.text, 'next')}`,
      open: tagged(log.text, 'Candidate').filter(c => !closes(closing, c)),
      evidence: tagged(log.text, 'Evidence').at(-1) ?? 'none yet',
    }
  }
  const unchecked = dream === undefined ? [] : lines(dream.text)
    .filter(line => /^\d+\. .*Unchecked\.?$/.test(line))
    .map(line => line.replace(/^\d+\. /, '').replace(/\s*Unchecked\.?$/, ''))
  return {
    goal: heading,
    leg: `no leg yet, next: ${field(main.text, 'next')}`,
    open: unchecked,
    evidence: main.text.split('## Log')[1]?.match(/^- .*$/gm)?.at(-1)?.slice(2) ?? 'none yet',
  }
}
