// Run with `claude plugin test plugins/lucid`. Bun cannot find `claude-code/testing`, so bunfig.toml keeps this file out of `bun test`.
import { expect, test } from 'claude-code/testing'

const pane = { plugin: 'lucid', component: 'Pane', requestId: 'mission', props: { title: 'Mission', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } } as const
const main = '---\nstatus: open\nnext: leg one\n---\n# Why the river rises\n\n## Log\n\n- 2026-12-20: gauge data\n'
const log = '---\nstatus: open\nnext: pick\n---\nGoal: Why the river rises\nLeg: 1, is snowmelt enough?\nEvidence: gauge data, `research-gauge.md`\nCandidate: what about rain?\n'

const setup = (on: any, opened: string[]) => {
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('ui.open', (_: any, e: any) => { opened.push(e.id ?? 'pane'); return { value: { isPlaced: true } } })
  on('clock.every', () => ({ value: undefined }))
  on('fs.list', () => ({ value: [
    { name: 'mission.md', kind: 'file', size: main.length, mtimeMs: 1, isLink: false },
    { name: 'expedition-river.md', kind: 'file', size: log.length, mtimeMs: 1, isLink: false }] }))
  on('fs.read', (_: any, e: any) => ({ value: e.path.endsWith('mission.md') ? main : log }))
}

test('shows the four parts on each surface once a Mission is read', async ($, on) => {
  const opened: string[] = []
  setup(on, opened)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/h/river/mission.md' })
  expect(opened.length).toBe(1)
  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...pane, surface })
    for (const text of [/Why the river rises/, /is snowmelt enough/, /what about rain/, /gauge data/])
      expect((await ui.find({ type: 'Text', text }))?.text === undefined).toBe(false)
    await ui.unmount()
  }
})

test('opens nothing for other files', async ($, on) => {
  const opened: string[] = []
  setup(on, opened)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/h/river/README.md' })
  expect(opened.length).toBe(0)
})

test('opens nothing in a run without a person', async ($, on) => {
  const opened: string[] = []
  setup(on, opened)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: false })
  await $.tool.call({ tool: 'Read', file_path: '/h/river/mission.md' })
  expect(opened.length).toBe(0)
})
