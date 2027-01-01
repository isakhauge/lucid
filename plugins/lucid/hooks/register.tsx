import type { Register } from 'claude-code'

import { isOpenFor, lineOf, missionFiles, namesFolder, openLine, placesOf, readMission, type Part } from './mission'

// The Mission pane. It reads the files of a Mission, changes none, and sends nothing.
const PANE = 'mission'

const NONE = 'No Mission is open in this session. To open one, ask /lucid:workspace to resume it.'

// The folder of the open Mission. `follow` says which tool calls set it.
let folder: string | undefined
let seen: string | undefined
let view: Part[] | undefined
// The files behind the pane, for the status line of a reply that lacks it.
let texts: { name: string; text: string }[] = []
let isTicking = false
let isInteractive = false
// Whether the pane opened for this Mission. After a resume it is filled first, and opens when the work goes on.
let isShown = false
// Whether this turn worked in the Mission or started a helper, and the helpers that are at work.
let isWorked = false
const helpers = new Set<string>()

async function refresh($: any) {
  const from = folder
  if (from === undefined) return
  const files: any[] = []
  const main = await $.fs.read(`${from}/mission.md`).catch(() => '')
  for (const at of placesOf(main))
    for (const f of await $.fs.list(at === '' ? from : `${from}/${at.slice(0, -1)}`).catch(() => []))
      if (f.name.endsWith('.claim') ? at !== '' : f.kind === 'file' && f.name.endsWith('.md'))
        files.push({ ...f, name: `${at}${f.name}` })
  const mark = files.map((f: any) => `${f.name}:${f.mtimeMs}:${f.size}`).join('|')
  if (from !== folder || mark === seen) return
  const read: typeof texts = []
  for (const f of files)
    read.push({ name: f.name, text: f.name.endsWith('.claim') ? '' : await $.fs.read(`${from}/${f.name}`) })
  // The Mission can change while its files are read.
  if (from !== folder) return
  seen = mark
  texts = read
  view = readMission(read)
  // Without its mission.md, the Mission is gone.
  if (view === undefined) folder = undefined
  $.ui.invalidate('ui.render')
}

const homeOf = async ($: any) => (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))

type Mission = { at: string; main: string }

// Only those in the usual home, because another one stands in a CLAUDE.md.
async function missionsOf($: any, isWanted: (main: string) => boolean): Promise<Mission[]> {
  const home = `${(await homeOf($))?.replaceAll('\\', '/')}/.lucid/missions`
  const all: Mission[] = await Promise.all((await $.fs.list(home)).map(async (f: any) =>
    ({ at: `${home}/${f.name}`, main: await $.fs.read(`${home}/${f.name}/mission.md`).catch(() => '') })))
  return all.filter(one => isWanted(one.main ?? ''))
}

// When a file of the Mission last changed. A Ticket changes its own file, and not mission.md.
async function lastWork($: any, { at, main }: Mission): Promise<number> {
  const lists = await Promise.all(placesOf(main).map(place => $.fs.list(`${at}/${place}`.replace(/\/$/, '')).catch(() => [])))
  return Math.max(0, ...lists.flat().filter((f: any) => f.name.endsWith('.md')).map((f: any) => f.mtimeMs))
}

// The Missions of a session, the one with the latest work first.
async function listedIn($: any, session: string): Promise<string[]> {
  const found = await missionsOf($, main => isOpenFor(main, session))
  if (found.length < 2) return found.map(one => one.at)
  const dated = await Promise.all(found.map(async one => ({ at: one.at, time: await lastWork($, one) })))
  return dated.sort((a, b) => b.time - a.time).map(one => one.at)
}

// What Claude cannot know after a start of this kind.
async function reminder($: any, e: { source: string; session_id: string; cwd?: string }): Promise<string | undefined> {
  if (e.source === 'resume' || e.source === 'compact') {
    const listed = await listedIn($, e.session_id).catch(() => [])
    // A compaction keeps this module, and the pane knows what the session worked on last.
    const missions = e.source === 'compact' && await isOpenNow($) ? [folder!, ...listed.filter(at => at !== folder)] : listed
    const [at, ...others] = missions
    if (at === undefined) return undefined
    if (isInteractive && at !== folder) await show($, at).catch(() => {})
    return `This session works in the Mission ${at}. ${others.length > 0 ? `It worked in ${others.join(' and in ')} before. The` : 'Its'} mission.md says where the work goes on.`
  }
  if (!isInteractive || e.source !== 'startup' && e.source !== 'clear') return undefined
  if (await isOpenNow($)) return `The Mission pane still shows the Mission ${folder}, from before the chat was cleared. Go on with it only when the user asks to.`
  const { cwd } = e
  return cwd === undefined ? undefined : openLine((await missionsOf($, main => namesFolder(main, cwd))).map(one => one.main))
}

const isOpenNow = async ($: any) => folder !== undefined
  && /^status: open\r?$/m.test(await $.fs.read(`${folder}/mission.md`).catch(() => '') ?? '')

async function show($: any, at: string) {
  folder = at
  seen = undefined
  view = undefined
  texts = []
  isShown = false
  await refresh($)
  if (isTicking) return
  isTicking = true
  $.clock.every(2000, () => refresh($))
}

// Reading a mission.md fills an empty pane, and does not replace a Mission on show: a search for the right
// Mission reads several. Work in a Mission does: a call that names another of its files, or writes its mission.md.
async function follow($: any, tool: string, input: object) {
  const home = await homeOf($)
  const named = missionFiles(input, home)
  const missions = []
  for (const at of new Set(named.map(f => f.folder)))
    if (at === folder || await $.fs.exists(`${at}/mission.md`).catch(() => false)) missions.push(at)
  const [at] = missions
  if (at === undefined || missions.length > 1) return
  const isWork = 'file_path' in input && tool !== 'Read'
    || named.some(f => f.folder === at && f.name !== 'mission.md')
  if (at === folder) await refresh($)
  else if (folder !== undefined && !isWork) return
  else await show($, at)
  isWorked = true
  if (!isShown) void open($)
}

async function open($: any) {
  if (view === undefined) return
  isShown = true
  await $.ui.open({ id: PANE, title: 'Mission' })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    isInteractive = e.isInteractive
    await $.command.register({ name: 'mission', description: 'Show the open Mission in a pane' })
    return next(e)
  })

  on('classic.SessionStart', async ($, e, next) => {
    const result = await next(e)
    if (e.source === 'clear') { isWorked = false; helpers.clear() }
    const text = await reminder($, e).catch(() => undefined)
    return text === undefined ? result : { ...result, additionalContext: [...(result.additionalContext ?? []), text] }
  })

  on('command.run', { command: 'mission' }, async $ => {
    if (folder === undefined) return { text: NONE }
    await refresh($)
    await open($)
    return { text: view === undefined ? NONE : 'Mission pane opened.' }
  })

  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    // The pane never fails a tool call.
    if (e.agentId !== undefined) helpers.add(e.agentId)
    else if (e.tool === 'Agent') isWorked = true
    if (isInteractive) await follow($, e.tool, e).catch(() => {})
    return ran
  })

  // Claude can forget the line in a short reply, such as while helpers work. This one comes from the files, without Claude.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined) {
      helpers.delete(e.agentId)
      return result
    }
    const isOfMission = isWorked || helpers.size > 0
    isWorked = false
    if (!isInteractive || !isShown || !isOfMission || e.reason !== 'answer') return result
    await refresh($).catch(() => {})
    const line = view && lineOf(texts, e.answer ?? '')
    if (line === undefined) return result
    // Without another mod, the text is the answer itself, which stands above already.
    const other = result?.text === e.answer ? undefined : result?.text
    return { ...result, text: other ? `${other} · ${line}` : line }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    if (view === undefined) return <Box><Text dimColor>{NONE}</Text></Box>
    return (
      <Box flexDirection="column" gap={1}>
        {view.map(part => (
          <Box flexDirection="column"><Text bold>{part.title}</Text>{part.body.map(b => {
            const [, mark, text] = /^([-✓○]) (.*)$/s.exec(b) ?? []
            return mark === undefined ? <Text>{b}</Text> : <Box flexDirection="row" gap={1}><Text>{mark}</Text><Text>{text}</Text></Box>
          })}</Box>
        ))}
      </Box>
    )
  })
}
