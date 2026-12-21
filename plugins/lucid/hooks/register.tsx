import type { Register } from 'claude-code'

import { readMission, type View } from './mission'

// The Mission pane. It reads the files of a Mission, changes none, and sends nothing.
const PANE = 'mission'

// The folder of a Mission is known once a tool call names its mission.md.
let folder: string | undefined
let seen = ''
let view: View | undefined
let isTicking = false
let isInteractive = false

async function refresh($: any) {
  if (folder === undefined) return
  const files = (await $.fs.list(folder).catch(() => []))
    .filter((f: any) => f.kind === 'file' && f.name.endsWith('.md'))
  const mark = files.map((f: any) => `${f.name}:${f.mtimeMs}:${f.size}`).join('|')
  if (mark === seen) return
  seen = mark
  const texts = []
  for (const f of files) texts.push({ name: f.name, text: await $.fs.read(`${folder}/${f.name}`) })
  view = readMission(texts)
  $.ui.invalidate('ui.render')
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

  on('command.run', { command: 'mission' }, async $ => {
    if (folder === undefined) return { text: 'No Mission is open in this session.' }
    await refresh($)
    await open($)
    return { text: view === undefined ? 'No Mission is open in this session.' : 'Mission pane opened.' }
  })

  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    const input = e as any
    const path = String(input.file_path ?? input.command ?? '')
      .match(/(\/[^\s'"]+)\/mission\.md/)?.[1]
    if (path !== undefined && isInteractive) {
      if (path !== folder) { folder = path; seen = '' }
      await refresh($)
      void open($)
      if (!isTicking) {
        isTicking = true
        $.clock.every(2000, () => refresh($))
      }
    }
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    if (view === undefined) return <Box><Text dimColor>No Mission.</Text></Box>
    const part = (title: string, ...body: string[]) => (
      <Box flexDirection="column"><Text bold>{title}</Text>{body.map(b => <Text>{b}</Text>)}</Box>
    )
    return (
      <Box flexDirection="column" gap={1}>
        {part('Goal', view.goal)}
        {part('Leg', view.leg)}
        {part(`Open questions (${view.open.length})`, ...view.open)}
        {part('Latest evidence', view.evidence)}
      </Box>
    )
  })
}
