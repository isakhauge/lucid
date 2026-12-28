import type { Register } from 'claude-code'

import { isOpenFor, missionFiles, placesOf, readMission, type Part } from './mission'

// The Mission pane. It reads the files of a Mission, changes none, and sends nothing.
const PANE = 'mission'

const NONE = 'No Mission is open in this session. To open one, ask /lucid:workspace to resume it.'

// The folder of the open Mission. `follow` says which tool calls set it.
let folder: string | undefined
let seen: string | undefined
let view: Part[] | undefined
let isTicking = false
let isInteractive = false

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
  const texts = []
  for (const f of files)
    texts.push({ name: f.name, text: f.name.endsWith('.claim') ? '' : await $.fs.read(`${from}/${f.name}`) })
  // The Mission can change while its files are read.
  if (from !== folder) return
  seen = mark
  view = readMission(texts)
  // Without its mission.md, the Mission is gone.
  if (view === undefined) folder = undefined
  $.ui.invalidate('ui.render')
}

const homeOf = async ($: any) => (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))

// The open Missions that list a session. Only those in the usual home, because another one stands in a CLAUDE.md.
async function missionsOf($: any, session: string): Promise<string[]> {
  const home = `${(await homeOf($))?.replaceAll('\\', '/')}/.lucid/missions`
  const found = await Promise.all((await $.fs.list(home)).map(async (f: any) =>
    isOpenFor(await $.fs.read(`${home}/${f.name}/mission.md`).catch(() => ''), session) ? [`${home}/${f.name}`] : []))
  return found.flat()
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
  if (at === folder) return refresh($)
  const isWork = 'file_path' in input && tool !== 'Read'
    || named.some(f => f.folder === at && f.name !== 'mission.md')
  if (folder !== undefined && !isWork) return
  folder = at
  seen = undefined
  view = undefined
  await refresh($)
  void open($)
  if (!isTicking) {
    isTicking = true
    $.clock.every(2000, () => refresh($))
  }
}

async function open($: any) {
  if (view !== undefined) await $.ui.open({ id: PANE, title: 'Mission' })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    isInteractive = e.isInteractive
    await $.command.register({ name: 'mission', description: 'Show the open Mission in a pane' })
    return next(e)
  })

  // After a compaction or a resume, Claude may no longer know which Mission the session works in.
  on('classic.SessionStart', { source: ['resume', 'compact'] }, async ($, e, next) => {
    const result = await next(e)
    const missions = await missionsOf($, e.session_id).catch(() => [])
    if (missions.length === 0) return result
    const text = `This session works in the Mission ${missions.join(' and in ')}. Its mission.md says where the work goes on.`
    return { ...result, additionalContext: [...(result.additionalContext ?? []), text] }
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
    if (isInteractive) await follow($, e.tool, e).catch(() => {})
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    if (view === undefined) return <Box><Text dimColor>{NONE}</Text></Box>
    return (
      <Box flexDirection="column" gap={1}>
        {view.map(part => (
          <Box flexDirection="column"><Text bold>{part.title}</Text>{part.body.map(b => <Text>{b}</Text>)}</Box>
        ))}
      </Box>
    )
  })
}
