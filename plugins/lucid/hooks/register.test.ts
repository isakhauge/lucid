// Run with `bun run test:pane`. Bun cannot find `claude-code/testing`, so bunfig.toml keeps this file out of `bun test`.
import { expect, test } from 'claude-code/testing'

const pane = { plugin: 'lucid', component: 'Pane', requestId: 'mission', props: { title: 'Mission', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } } as const
const main = '---\nstatus: open\nnext: stage one\n---\n# Why the river rises\n\n## Log\n\n- 2026-12-20: gauge data\n'
const log = '---\nstatus: open\nnext: pick\n---\nGoal: Why the river rises\nStage: 1, is snowmelt enough?\nEvidence: gauge data, `research-gauge.md`\nCandidate: what about rain?\nRecommended: what about rain?, because it is cheap\n'

const setup = (on: any, opened: string[]) => {
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  on('ui.open', (_: any, e: any) => { opened.push(e.id ?? 'pane'); return { value: { isPlaced: true } } })
  on('clock.every', () => ({ value: undefined }))
  on('env.get', () => ({ value: '/h' }))
  on('fs.exists', (_: any, e: any) => ({ value: e.path === '/h/river/mission.md' }))
  on('fs.list', (_: any, e: any) => ({ value: e.path !== '/h/river' ? [] : [
    { name: 'mission.md', kind: 'file', size: main.length, mtimeMs: 1, isLink: false },
    { name: 'expedition-river.md', kind: 'file', size: log.length, mtimeMs: 1, isLink: false }] }))
  on('fs.read', (_: any, e: any) => ({ value: e.path.endsWith('mission.md') ? main : log }))
}

test('shows the parts, and whose turn it is, on each surface once a Mission is read', async ($, on) => {
  const opened: string[] = []
  setup(on, opened)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/h/river/mission.md' })
  expect(opened.length).toBe(1)
  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...pane, surface })
    for (const text of [/Why the river rises/, /is snowmelt enough/, /Waiting for you: 1 answer/, /Pick the next question. Recommended: what about rain/, /gauge data/])
      expect((await ui.find({ type: 'Text', text }))?.text === undefined).toBe(false)
    await ui.unmount()
  }
})

// Missions by folder, each a set of files. HOME is /h.
const world = (on: any, missions: Record<string, Record<string, string>>, times: Record<string, number> = {}) => {
  const opened: string[] = []
  const texts = new Map(Object.entries(missions).flatMap(([dir, files]) =>
    Object.entries(files).map(([name, text]) => [`${dir}/${name}`, text] as const)))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }))
  on('tool.call', () => ({ result: {} }))
  on('ui.open', (_: any, e: any) => { opened.push(e.id ?? 'pane'); return { value: { isPlaced: true } } })
  on('clock.every', () => ({ value: undefined }))
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? '/h' : undefined }))
  on('fs.exists', (_: any, e: any) => ({ value: texts.has(e.path) }))
  on('fs.list', (_: any, e: any) => ({ value: Object.entries(missions[e.path] ?? {}).map(([name, text]) =>
    ({ name, kind: name.endsWith('.claim') ? 'dir' : 'file', size: text.length, mtimeMs: times[`${e.path}/${name}`] ?? 1, isLink: false })) }))
  on('fs.read', (_: any, e: any) => ({ value: texts.get(e.path) }))
  on('classic.SessionStart', () => ({ additionalContext: ['of another hook'] }))
  return opened
}
const mission = (goal: string) => `---\nstatus: open\nnext: plan it\n---\n# ${goal}\n\n## Log\n\n- 2026-12-20: opened\n`
const start = ($: any, isInteractive = true) => $.session.start({ cwd: '/', surface: 'terminal', isInteractive })
const shows = async ($: any, text: RegExp) => {
  const ui = await $.ui.mount({ ...pane, surface: 'terminal' })
  const found = await ui.find({ type: 'Text', text })
  await ui.unmount()
  return found !== undefined && found !== null
}

const A = '/h/.lucid/missions/a'
const B = '/h/.lucid/missions/b'
const SPACED = '/h/my missions/c'
const three = {
  [A]: { 'mission.md': mission('Goal A') },
  [B]: { 'mission.md': mission('Goal B'), 'plan.md': '- 2026-12-20: Open: who pays?\n' },
  [SPACED]: { 'mission.md': mission('Goal C') },
}

for (const [name, call, goal] of [
  ['a tilde', { tool: 'Bash', command: 'cat ~/.lucid/missions/a/mission.md' }, /Goal A/],
  ['$HOME', { tool: 'Bash', command: 'cat "$HOME/.lucid/missions/a/mission.md"' }, /Goal A/],
  ['${HOME}', { tool: 'Bash', command: 'head -5 ${HOME}/.lucid/missions/a/mission.md; echo done' }, /Goal A/],
  ['a file path with a space', { tool: 'Read', file_path: `${SPACED}/mission.md` }, /Goal C/],
  ['a quoted path with a space', { tool: 'Bash', command: `cat "${SPACED}/mission.md"` }, /Goal C/],
  ['an escaped space', { tool: 'Bash', command: 'cat ~/my\\ missions/c/mission.md' }, /Goal C/],
] as const) {
  test(`finds the Mission by ${name}`, async ($, on) => {
    const opened = world(on, three)
    await start($)
    await $.tool.call(call as any)
    expect(opened.length).toBe(1)
    expect(await shows($, goal)).toBe(true)
  })
}

test('stays on its Mission when the new folder has no mission.md, or the path is a glob', async ($, on) => {
  const opened = world(on, three)
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  await $.tool.call({ tool: 'Write', file_path: '/h/gone/mission.md' } as any)
  await $.tool.call({ tool: 'Bash', command: 'cat ~/.lucid/missions/*/plan.md' })
  expect(opened.length).toBe(1)
  expect(await shows($, /Goal A/)).toBe(true)
})

test('writing the note of an artifact is work in its Mission', async ($, on) => {
  world(on, three)
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  await $.tool.call({ tool: 'Write', file_path: `${B}/artifacts/orders-a.md` } as any)
  expect(await shows($, /Goal B/)).toBe(true)
})

test('reading the mission.md of others does not switch, working in one does', async ($, on) => {
  const opened = world(on, three)
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  await $.tool.call({ tool: 'Read', file_path: `${B}/mission.md` })
  expect(await shows($, /Goal A/)).toBe(true)
  await $.tool.call({ tool: 'Read', file_path: `${B}/plan.md` })
  expect(await shows($, /Goal B/)).toBe(true)
  expect(await shows($, /Open decisions \(1\)/)).toBe(true)
  await $.tool.call({ tool: 'Edit', file_path: `${A}/mission.md` } as any)
  expect(await shows($, /Goal A/)).toBe(true)
  expect(opened.length).toBe(3)
})

test('a command that names several Missions opens none', async ($, on) => {
  const opened = world(on, three)
  await start($)
  await $.tool.call({ tool: 'Bash', command: `head -9 ${A}/mission.md ${B}/mission.md` })
  expect(opened.length).toBe(0)
})

test('opens the pane once for one Mission', async ($, on) => {
  const opened = world(on, three)
  await start($)
  for (const name of ['mission.md', 'plan.md', 'mission.md'])
    await $.tool.call({ tool: 'Read', file_path: `${B}/${name}` })
  expect(opened.length).toBe(1)
})

test('opens the pane once when the files of a Mission are read side by side', async ($, on) => {
  const opened = world(on, three)
  await start($)
  await Promise.all(['mission.md', 'plan.md'].map(name =>
    $.tool.call({ tool: 'Read', file_path: `${B}/${name}` })))
  expect(opened.length).toBe(1)
  expect(await shows($, /Goal B/)).toBe(true)
})

test('lets go of a Mission that is deleted, so that reading another one opens it', async ($, on) => {
  const missions: Record<string, Record<string, string>> = { ...three }
  const opened = world(on, missions)
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  delete missions[A]
  await $.tool.call({ tool: 'Bash', command: `rm -r ${A}/mission.md` })
  expect(await shows($, /No Mission is open/)).toBe(true)
  await $.tool.call({ tool: 'Read', file_path: `${B}/mission.md` })
  expect(await shows($, /Goal B/)).toBe(true)
  expect(opened.length).toBe(2)
})

test('/mission says how to open a Mission when none is open', async ($, on) => {
  world(on, three)
  await start($)
  const ran: any = await $.command.run({ command: 'mission', args: '' } as any)
  expect(/lucid:workspace/.test(JSON.stringify(ran))).toBe(true)
})

test('opens nothing for other files', async ($, on) => {
  const opened: string[] = []
  setup(on, opened)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Read', file_path: '/h/README.md' })
  expect(opened.length).toBe(0)
})

test('opens nothing in a run without a person', async ($, on) => {
  const opened: string[] = []
  setup(on, opened)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: false })
  await $.tool.call({ tool: 'Read', file_path: '/h/river/mission.md' })
  expect(opened.length).toBe(0)
})

test('shows the ready Ticket from the folder of the Tickets, and moves on when it is claimed', async ($, on) => {
  const ticket = (title: string, status: string) => `---\nstatus: ${status}\nblocked-by: none\n---\n# ${title}\n`
  const missions: Record<string, Record<string, string>> = {
    [A]: { 'mission.md': mission('Goal A') },
    [`${A}/tickets`]: { '01-a.md': ticket('01: First', 'done'), '02-b.md': ticket('02: Second', 'open') },
  }
  world(on, missions)
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  expect(await shows($, /Ready: 02: Second/)).toBe(true)
  missions[`${A}/tickets`]!['02-b.claim'] = ''
  await $.tool.call({ tool: 'Read', file_path: `${A}/tickets/02-b.md` })
  expect(await shows($, /In work: 02: Second/)).toBe(true)
})

test('reads a Mission with a layout in its folders, and a flat one only as a flat one', async ($, on) => {
  const ticket = '---\nstatus: open\nblocked-by: none\n---\n# 01: First\n'
  const plan = '- 2026-12-20: Open: who pays?\n'
  world(on, {
    ...three,
    [A]: { 'mission.md': mission('Goal A').replace('next: plan it', 'next: plan it\nlayout: 2') },
    [`${A}/planning`]: { 'plan.md': plan },
    [`${A}/building/tickets`]: { '01-a.md': ticket },
    [`${SPACED}/planning`]: { 'plan.md': plan },
  })
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${SPACED}/mission.md` })
  expect(await shows($, /Open questions/)).toBe(false)
  await $.tool.call({ tool: 'Read', file_path: `${A}/planning/plan.md` })
  expect(await shows($, /Goal A/)).toBe(true)
  expect(await shows($, /who pays/)).toBe(true)
  expect(await shows($, /Ready: 01: First/)).toBe(true)
})

const listed = (goal: string, status = 'open') =>
  mission(goal).replace('status: open', `status: ${status}`).replace('## Log', '## Sessions\n\n- 2026-12-20: s1\n\n## Log')
const told = async ($: any, source: string, session_id: string, cwd = '/') =>
  (await $.classic.SessionStart({ source, session_id, cwd } as any)).additionalContext?.join('\n')
const HOME_OF = '/h/.lucid/missions'

test('after a resume or a compaction, says in which open Mission the session works', async ($, on) => {
  const missions: Record<string, Record<string, string>> = {
    [HOME_OF]: { a: '', b: '', c: '' },
    [A]: { 'mission.md': listed('Goal A') },
    [B]: { 'mission.md': mission('Goal B') },
    [`${HOME_OF}/c`]: { 'mission.md': listed('Goal C', 'done') },
  }
  world(on, missions)
  for (const source of ['resume', 'compact'])
    expect(await told($, source, 's1')).toBe(`of another hook\nThis session works in the Mission ${A}. Its mission.md says where the work goes on.`)
  for (const source of ['startup', 'clear', 'fork']) expect(await told($, source, 's1')).toBe('of another hook')
  expect(await told($, 'resume', 's2')).toBe('of another hook')
  delete missions[HOME_OF]
  delete missions[A]
  expect(await told($, 'compact', 's1')).toBe('of another hook')
})

test('names the Mission with the latest work first, also when only a Ticket of it changed', async ($, on) => {
  world(on, {
    [HOME_OF]: { a: '', b: '' },
    [A]: { 'mission.md': listed('Goal A') },
    [B]: { 'mission.md': listed('Goal B').replace('next: plan it', 'next: plan it\nlayout: 2') },
    [`${B}/building/tickets`]: { '01-a.md': '---\nstatus: open\n---\n# 01: First\n' },
  }, { [`${A}/mission.md`]: 5, [`${B}/building/tickets/01-a.md`]: 9 })
  expect(await told($, 'resume', 's1')).toContain(`This session works in the Mission ${B}. It worked in ${A} before.`)
})

test('after a resume, /mission shows the Mission, and the pane opens by itself once the work goes on', async ($, on) => {
  const opened = world(on, { [HOME_OF]: { a: '', b: '' }, [A]: { 'mission.md': listed('Goal A') }, [B]: { 'mission.md': mission('Goal B') } })
  await start($)
  await told($, 'resume', 's1')
  expect(opened.length).toBe(0)
  expect(await shows($, /Goal A/)).toBe(true)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  expect(opened.length).toBe(1)
  const ran: any = await $.command.run({ command: 'mission', args: '' } as any)
  expect(/pane opened/.test(JSON.stringify(ran))).toBe(true)
})

test('after a compaction, knows the Mission on show, also when it lists no session', async ($, on) => {
  world(on, { [HOME_OF]: { a: '', b: '' }, [A]: { 'mission.md': listed('Goal A') }, [B]: { 'mission.md': mission('Goal B') } })
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${B}/mission.md` })
  expect(await told($, 'compact', 's2')).toContain(`This session works in the Mission ${B}. Its`)
  expect(await told($, 'compact', 's1')).toContain(`This session works in the Mission ${B}. It worked in ${A} before.`)
  expect(await shows($, /Goal B/)).toBe(true)
})

test('after /clear, says which Mission the pane still shows', async ($, on) => {
  world(on, { [HOME_OF]: { a: '' }, [A]: { 'mission.md': mission('Goal A') } })
  await start($)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  expect(await told($, 'clear', 's3')).toBe(`of another hook\nThe Mission pane still shows the Mission ${A}, from before the chat was cleared. Go on with it only when the user asks to.`)
})

test('a new session in a folder with open Missions hears of them in one line, with a person only', async ($, on) => {
  const at = (goal: string) => mission(goal).replace('## Log', '## Repos\n\n- /w/shop, branch `main`\n\n## Log')
  world(on, { [HOME_OF]: { a: '', b: '' }, [A]: { 'mission.md': at('Goal A') }, [B]: { 'mission.md': mission('Goal B') } })
  expect(await told($, 'startup', 's9', '/w/shop/src')).toBe('of another hook')
  await start($)
  const line = 'of another hook\nLucid has 1 open Mission for this folder, with the goal "Goal A". If the user wants to go on with earlier work, use lucid:workspace. Otherwise do not mention it.'
  expect(await told($, 'startup', 's9', '/w/shop/src')).toBe(line)
  expect(await told($, 'clear', 's9', '/w/shop')).toBe(line)
  expect(await told($, 'startup', 's9', '/w/other')).toBe('of another hook')
  expect(await shows($, /No Mission is open/)).toBe(true)
})

test('shows the status line under a reply of the Mission that lacks it, and under no other', async ($, on) => {
  const missions: Record<string, Record<string, string>> = {
    [A]: { 'mission.md': mission('Goal A').replace('next: plan it', 'next: plan it\nphase: Build') },
    [B]: { 'mission.md': mission('Goal B') },
  }
  world(on, missions)
  // As Claude Code does: without another mod, the text is the answer itself.
  let other: string | undefined
  on('turn.complete', (_: any, e: any) => ({ text: other ?? e.answer }))
  await start($)
  const under = async (more: object = {}) => ((await $.turn.complete({ turnId: 't', reason: 'answer', answer: 'The helpers are still at work.', isAborted: false, durationMs: 1, ...more } as any)) as any)?.text
  const answer = 'The helpers are still at work.'
  expect(await under()).toBe(answer)
  await $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  const look = () => $.tool.call({ tool: 'Read', file_path: `${A}/mission.md` })
  const line = 'Build · no tickets · finish line: not agreed yet · waiting for you: nothing'
  expect(await under()).toBe(line)
  // The next turn has nothing to do with the Mission.
  expect(await under()).toBe(answer)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'helper' } as any)
  for (const _ of [1, 2]) expect(await under()).toBe(line)
  expect(await under({ agentId: 'helper' })).toBe(answer)
  expect(await under()).toBe(answer)
  await look()
  expect(await under({ answer: `${line}\n\nDone.` })).toBe(`${line}\n\nDone.`)
  await look()
  expect(await under({ reason: 'aborted', isAborted: true })).toBe(answer)
  other = 'Done in 12 seconds'
  await look()
  expect(await under()).toBe(`Done in 12 seconds · ${line}`)
  other = undefined
  await look()
  await told($, 'clear', 's3')
  expect(await under()).toBe(answer)
  await look()
  delete missions[A]
  expect(await under()).toBe(answer)
})
