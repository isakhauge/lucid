import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isOpenFor, missionFiles, namesFolder, openLine, placesOf, readMission } from '../../plugins/lucid/hooks/mission'
import { parse, save, statusLine } from '../../plugins/lucid/skills/workspace-save-result/scripts/mission'

// These tests can run inside a session of Claude Code, which has an ID of its own.
delete process.env.CLAUDE_CODE_SESSION_ID

const main = { name: 'mission.md', text: '---\nstatus: open\nnext: start an expedition\n---\n# Heading goal\n\n## Log\n\n- 2026-12-20: old\n- 2026-12-21: dream ended\n' }
const log = {
  name: 'expedition-x.md',
  text: '---\nstatus: open\nupdated: 2026-12-21\nnext: pick\n---\nGoal: Real goal\n\n## Free heading\nStage: 1, why?\nEvidence: a, src1\nEvidence: b, src2\nCandidate: q1\nCandidate: q2\nCandidate: q3\nPicked: q1\nRejected: q2, because less\nStage: 2, q1?\n',
}
const dream = { name: 'dream-x.md', text: '---\nstatus: done\n---\n## What would have to be true\n\n1. Cause is shared. Unchecked.\n2. Counting works. Checked.\n' }
const plan = (text: string) => ({ name: 'plan.md', text: `---\nstatus: open\n---\n${text}` })
const open = (...files: { name: string; text: string }[]) =>
  readMission([main, ...files])?.find(part => part.title.startsWith('Open questions'))

test('reads the same from both layouts', () => {
  const files = [log, dream, plan('- 2026-12-20: Open: who pays?\n'), ticket('tickets/01-invite.md', '01: Invite a member'), claim('tickets/01-invite.claim'), ticket('decisions/02-store.md', '02: Which store?')]
  const folder = (name: string) => /^expedition/.test(name) ? 'research/' : /^tickets/.test(name) ? 'building/' : 'planning/'
  const layered = files.map(f => ({ ...f, name: `${folder(f.name)}${f.name}` }))
  expect(readMission([main, ...layered])).toEqual(readMission([main, ...files]))
  expect(readMission([main, ...layered.slice(1)])).toEqual(readMission([main, ...files.slice(1)]))
  for (const f of layered) expect(placesOf(main.text.replace('\n---\n#', '\nlayout: 2\n---\n#'))).toContain(f.name.replace(/[^/]*$/, ''))
  for (const f of files) expect(placesOf(main.text)).toContain(f.name.replace(/[^/]*$/, ''))
  // Only the opening lines count.
  expect(placesOf(`${main.text}\nlayout: 2\n`)).toEqual(placesOf(main.text))
})

test('nothing without mission.md', () => expect(readMission([log])).toBeUndefined())

test('reads an expedition log by its fixed line starts', () => {
  expect(readMission([main, log])).toEqual([
    { title: 'Goal', body: ['Heading goal'] },
    { title: 'Stage', body: ['2, q1?'] },
    { title: 'Next step', body: ['Stage 2 is not finished.'] },
    { title: 'Open questions (1)', body: ['q3'] },
    { title: 'Latest evidence', body: ['b, src2'] },
  ])
})

test('an older log, with `Leg:` for a stage, still shows its current stage', () => {
  const stage = (text: string) => readMission([main, { ...log, text }])?.find(part => part.title === 'Stage')?.body
  const old = log.text.replaceAll('Stage: ', 'Leg: ')
  expect(stage(old)).toEqual(['2, q1?'])
  expect(stage(`${old}Stage: 3, q3?\n`)).toEqual(['3, q3?'])
})

test('when a stage ends with candidates, it is the user\'s turn, with the recommended one', () => {
  const turn = (text: string) => readMission([main, { ...log, text }])?.find(part => part.title === 'Next step')?.body
  const waiting = `${log.text}Candidate: q4\nDropped: q5, too near q1\n`
  // Until the recommendation stands there, the stage can still be cut off.
  expect(turn(waiting)).toEqual(['Stage 2 is not finished.'])
  expect(turn(`${waiting}Recommended: q4, because it is cheap\n`)).toEqual(['Your turn: pick the next question.', 'Recommended: q4'])
  // Older logs give the reason in their own way, and say `Leg:`.
  expect(turn(`${waiting}Recommended: q4 (gap). It is cheap.\n`.replaceAll('Stage: ', 'Leg: '))).toEqual(['Your turn: pick the next question.', 'Recommended: q4 (gap). It is cheap.'])
  // The user picked, and then the next stage runs.
  expect(turn(`${waiting}Recommended: q4, because it is cheap\nPicked: q4\n`)).toEqual(['The next stage has not begun: q4'])
  expect(turn(`${waiting}Recommended: q4, because it is cheap\nPicked: q4\nStage: 3, q4?\n`)).toEqual(['Stage 3 is not finished.'])
  expect(turn(`${waiting}Recommended: q4, because it is cheap\nPicked: q4\nStage: 3, q4?\nCandidate: q6\n`)).toEqual(['Stage 3 is not finished.'])
})

test('the goal is the one of mission.md, which can change, and that of a log only without it', () => {
  const goal = (text: string) => readMission([{ ...main, text }, log])?.[0]?.body
  expect(goal(main.text)).toEqual(['Heading goal'])
  expect(goal(main.text.replace('# Heading goal\n', ''))).toEqual(['Real goal'])
})

test('a finished expedition says so beside its last stage, and then how the Mission goes on', () => {
  const done = { ...log, text: `${log.text}Candidate: q4\n`.replace('status: open', 'status: done') }
  const parts = (goal = main, ...files: { name: string; text: string }[]) => readMission([goal, done, ...files])?.slice(1, 3)
  const stage = { title: 'Stage', body: ['2, q1?'] }
  expect(parts()).toEqual([stage, { title: 'Next step', body: ['The expedition is finished.', 'start an expedition'] }])
  expect(parts(main, ticket('tickets/01-invite.md', '01: Invite a member')))
    .toEqual([stage, { title: 'Next step', body: ['The expedition is finished.', 'Ready: 01: Invite a member'] }])
  expect(parts({ ...main, text: main.text.replace(/^next: .*$/m, 'next: none') })?.[1]?.body).toEqual(['The expedition is finished.'])
  expect(parts({ ...main, text: main.text.replace('status: open', 'status: done') })).toEqual([stage, { title: 'Next step', body: ['Finished.'] }])
})

test('a Mission whose goal is reached is finished, also without an expedition', () => {
  const done = { ...main, text: main.text.replace('status: open', 'status: done') }
  expect(readMission([done])?.[1]).toEqual({ title: 'Next step', body: ['Finished.'] })
})

test('a candidate that a later stage offers again is open again, and shows once', () => {
  const again = { ...log, text: `${log.text}Candidate: q2\nCandidate: q3\n` }
  expect(open(again)?.body).toEqual(['q3', 'q2'])
})

test('an expedition without a stage shows its next step', () => {
  const fresh = { name: 'expedition-x.md', text: '---\nstatus: open\nnext: stage one\n---\nGoal: Real goal\n' }
  expect(readMission([main, fresh])).toEqual([
    { title: 'Goal', body: ['Heading goal'] },
    { title: 'Next step', body: ['stage one'] },
    { title: 'Open questions (0)', body: [] },
  ])
})

test('a Mission from a dream has a next step and a log entry, not a stage and evidence', () => {
  expect(readMission([main, dream])).toEqual([
    { title: 'Goal', body: ['Heading goal'] },
    { title: 'Next step', body: ['start an expedition'] },
    { title: 'Open questions (1)', body: ['Cause is shared.'] },
    { title: 'Latest log entry', body: ['2026-12-21: dream ended'] },
  ])
})

test('shows how many sessions a Mission lists, with the newest three, and knows a session of an open one', () => {
  const mission = mkdtempSync(join(tmpdir(), 'pane-sessions-'))
  try {
    const file = join(mission, 'a', 'mission.md')
    save(parse(file, 'goal: A goal\nnext: plan it\n'), { today: '2026-12-20', session: 's1' })
    for (const n of [2, 3, 4]) save(parse(file, ''), { today: `2026-12-2${n}`, session: `s${n}` })
    const text = readFileSync(file, 'utf8')
    expect(readMission([{ name: 'mission.md', text }])?.slice(-2)).toEqual([
      { title: 'Latest log entry', body: ['2026-12-20: Opened the Mission'] },
      { title: 'Sessions (4)', body: ['2026-12-22: s2', '2026-12-23: s3', '2026-12-24: s4'] },
    ])
    expect(isOpenFor(text.replaceAll('\n', '\r\n'), 's1')).toBe(true)
    expect(isOpenFor(text, 's')).toBe(false)
    expect(isOpenFor(text.replace('status: open', 'status: done'), 's1')).toBe(false)
    expect(isOpenFor(main.text, 's1')).toBe(false)
  } finally { rmSync(mission, { recursive: true, force: true }) }
})

test('leaves out the open questions when no file holds any kind of them', () => {
  expect(open()).toBeUndefined()
  expect(open({ name: 'research-x.md', text: 'Open: not a plan' })).toBeUndefined()
})

test('counts the open entries of a plan, without the superseded ones', () => {
  expect(open(plan([
    '- 2026-12-20: Decided: Bun. Why: fast. Rejected: Node, because slow.',
    '- 2026-12-20: Open: who pays?',
    '- 2026-12-20: Open: which region? Superseded on 2026-12-21: Norway.',
    '- 2026-12-20: Open: which day?',
    '  Superseded on 2026-12-21: Friday.',
    '- 2026-12-20: Deferred: the logo, until May.',
  ].join('\n')))).toEqual({ title: 'Open questions (1)', body: ['who pays?'] })
})

test('shows the open questions of a plan beside those of an expedition', () => {
  expect(open(log, plan('- 2026-12-20: Open: who pays?\n'))?.body).toEqual(['q3', 'who pays?'])
})

// The Tickets of a Mission, by the path of each file in it. A claim is a folder, so it has no text.
const ticket = (path: string, title: string, status = 'open', blockedBy = 'none') =>
  ({ name: path, text: `---\nstatus: ${status}\nblocked-by: ${blockedBy}\n---\n# ${title}\n` })
const claim = (path: string) => ({ name: path, text: '' })
const next = (...files: { name: string; text: string }[]) =>
  readMission([{ ...main, text: main.text.replace('start an expedition', 'build ticket 01') }, ...files])
    ?.find(part => part.title === 'Next step')?.body

test('after a Ticket is closed, the next step is the ready Ticket and not the old next of mission.md', () => {
  expect(next(
    ticket('tickets/03-list.md', '03: List members', 'open', '02'),
    ticket('tickets/02-remove.md', '02: Remove a member', 'open', '01'),
    ticket('tickets/01-invite.md', '01: Invite a member', 'done'),
  )).toEqual(['Ready: 02: Remove a member'])
})

test('a claimed Ticket is in work, and the next ready one comes after it', () => {
  expect(next(
    ticket('tickets/01-invite.md', '01: Invite a member'), claim('tickets/01-invite.claim'),
    ticket('tickets/02-remove.md', '02: Remove a member'),
  )).toEqual(['In work: 01: Invite a member', 'Ready: 02: Remove a member'])
})

test('a decision comes before a build Ticket, and each blocker is looked up in its own folder', () => {
  expect(next(
    ticket('tickets/01-invite.md', 'Invite a member'),
    ticket('decisions/01-store.md', 'Which store?', 'dropped'),
    ticket('decisions/02-region.md', 'Which region?', 'open', '01'),
  )).toEqual(['Ready: 02: Which region?'])
})

test('says so when every open Ticket waits, also for one that does not exist', () => {
  expect(next(ticket('tickets/02-remove.md', '02: Remove a member', 'open', '01'))).toEqual(['No open Ticket is ready.'])
})

test('keeps the next of mission.md without open Tickets, and says when all are closed', () => {
  expect(next()).toEqual(['build ticket 01'])
  expect(next(ticket('tickets/01-invite.md', '01: Invite a member', 'done')))
    .toEqual(['Every Ticket is closed.', 'Check whether the goal is reached.'])
  const others = { ...main, text: main.text.replace('start an expedition', 'print the menu') }
  expect(readMission([others, ticket('tickets/01-invite.md', '01: Invite a member', 'done')])?.[1]?.body).toEqual(['Every Ticket is closed.', 'print the menu'])
})

/** With the line that says whose move it is. */
const waits = (file: { name: string; text: string }) => ({ ...file, text: file.text.replace('\n---\n', '\nwaits-for: you\n---\n') })

test('what waits for the user comes first, then what is half done, then the ready Ticket', () => {
  const steps = (...files: { name: string; text: string }[]) => readMission([main, ...files])?.find(part => part.title === 'Next step')?.body
  const tickets = [ticket('tickets/01-invite.md', '01: Invite a member'), claim('tickets/01-invite.claim'), ticket('tickets/02-remove.md', '02: Remove a member')]
  const dreamt = { name: 'planning/dream-x.md', text: '---\nstatus: open\nnext: pick one of four goals\n---\n' }
  expect(steps(log, ...tickets)).toEqual(['Stage 2 is not finished.', 'In work: 01: Invite a member', 'Ready: 02: Remove a member'])
  expect(steps(log, ...tickets, waits(dreamt))?.[0]).toBe('Your turn: pick one of four goals')
  expect(steps({ ...log, text: `${log.text}Candidate: q4\nRecommended: q4, because it is cheap\n` }, ...tickets))
    .toEqual(['Your turn: pick the next question.', 'Recommended: q4', 'In work: 01: Invite a member', 'Ready: 02: Remove a member'])
})

test('a Ticket that waits for the user is not ready, and says what it waits for', () => {
  const asked = ticket('tickets/01-invite.md', '01: Invite a member')
  const text = waits(asked).text.replace('status: open\n', 'status: open\nnext: choose the text of the mail\n')
  expect(next({ ...asked, text })).toEqual(['Your turn: 01: Invite a member: choose the text of the mail'])
  expect(next({ ...asked, text }, ticket('tickets/02-remove.md', '02: Remove a member')))
    .toEqual(['Your turn: 01: Invite a member: choose the text of the mail', 'Ready: 02: Remove a member'])
  expect(next({ ...asked, text: text.replace('status: open', 'status: done') })?.[0]).toBe('Every Ticket is closed.')
})

test('says once what several files wait for, and takes that of mission.md only when no other waits', () => {
  const steps = (...files: { name: string; text: string }[]) => readMission(files)?.find(part => part.title === 'Next step')?.body
  const mine = waits(main)
  expect(steps(mine)).toEqual(['Your turn: start an expedition'])
  const version = (letter: string) => waits({ name: `artifacts/late-${letter}.md`, text: '---\nstatus: open\nnext: pick a version\n---\n# Red\n' })
  expect(steps(mine, version('a'), version('b'))).toEqual(['Your turn: pick a version'])
  // Only the opening lines count, and only of a file that is open.
  expect(steps(main, { name: 'plan.md', text: '---\nstatus: open\n---\nwaits-for: you\n' })).toEqual(['start an expedition'])
  expect(steps(main, { ...version('a'), text: version('a').text.replace('status: open', 'status: done') })).toEqual(['start an expedition'])
})

test('a pick in the log ends the turn that mission.md still names, until mission.md is newer', () => {
  const steps = (updated: string, text: string) => readMission([
    { ...main, text: waits(main).text.replace('status: open\n', `status: open\nupdated: ${updated}\n`) }, { ...log, text },
  ])?.find(part => part.title === 'Next step')?.body
  const picked = `${log.text}Candidate: q4\nRecommended: q4, because it is cheap\nPicked: q4\n`
  expect(steps('2026-12-21', picked)).toEqual(['The next stage has not begun: q4'])
  expect(steps('2026-12-21', `${picked}Stage: 3, q4?\n`)).toEqual(['Stage 3 is not finished.'])
  expect(steps('2026-12-22', picked)).toEqual(['Your turn: start an expedition', 'The next stage has not begun: q4'])
})

test('of two open expeditions, shows the one that was worked on last', () => {
  const at = (name: string, date: string, question: string) => ({ name: `expedition-${name}.md`, text: `---\nstatus: open\nupdated: ${date}\n---\nStage: 1, ${question}\n` })
  expect(readMission([main, at('a', '2026-12-20', 'old?'), at('b', '2026-12-22', 'new?')])?.[1]?.body).toEqual(['1, new?'])
})

test('a new session hears in one line of the open Missions of its folder, and else of none', () => {
  const text = (repo: string, goal = 'Late orders stand out', updated = '2026-12-20') => `---\nstatus: open\nupdated: ${updated}\n---\n# ${goal}\n\n## Repos\n\n- ${repo}\n\n## Log\n`
  const shop = text('/w/shop, branch `late`, worktree /h/.lucid/missions/late/worktrees/shop')
  for (const cwd of ['/w/shop', '/w/shop/src', '/h/.lucid/missions/late/worktrees/shop']) expect(namesFolder(shop, cwd)).toBe(true)
  for (const cwd of ['/w', '/w/shop-two', '/']) expect(namesFolder(shop, cwd)).toBe(false)
  expect(namesFolder(text('none'), '/w/shop')).toBe(false)
  expect(namesFolder(text('C:/w/shop, branch `main`'), 'c:\\w\\shop\\src')).toBe(true)
  expect(namesFolder(shop.replace('status: open', 'status: done'), '/w/shop')).toBe(false)
  expect(openLine([])).toBeUndefined()
  const line = openLine([shop, text('/w/shop', `Orders ship ${'fast '.repeat(60)}`, '2026-12-22')])!
  expect(line).toStartWith('Lucid has 2 open Missions for this folder, the latest with the goal "Orders ship fast')
  expect(line).toContain('lucid:workspace')
  expect(line.length).toBeLessThan(330)
  expect(openLine([shop])).toStartWith('Lucid has 1 open Mission for this folder, with the goal "Late orders stand out".')
})

test('reads a Ticket in the form of the ticket file rule', () => {
  const form = skill('shared/references/ticket-files.md').match(/```markdown\r?\n([\s\S]*?)```/)?.[1] ?? ''
  const text = form.replace(/^blocked-by: .*$/m, 'blocked-by: none').replace(/<NN>: <title>/, '01: Invite a member')
  expect(next({ name: 'tickets/01-invite.md', text })).toEqual(['Ready: 01: Invite a member'])
})

test('a Mission that was given up says so, and offers no Ticket and no other next step', () => {
  const dropped = { ...main, text: main.text.replace('status: open', 'status: dropped').replace(/^next: .*$/m, 'next: none') + '- 2026-12-22: Dropped, because the shop closes\n' }
  const parts = readMission([dropped, ticket('tickets/01-invite.md', '01: Invite a member'), claim('tickets/01-invite.claim')])
  expect(parts?.find(part => part.title === 'Next step')?.body).toEqual(['You gave up this Mission. Its files are still there.'])
  expect(parts?.find(part => part.title === 'Latest log entry')?.body).toEqual(['2026-12-22: Given up, because the shop closes'])
  expect(readMission([dropped, log])?.map(part => part.title)).toEqual(['Goal', 'Next step', 'Left open (1)', 'Latest evidence'])
})

// The line formats as the skills give them, with each <placeholder> filled in.
const skill = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const written = (text: string, format: RegExp) => {
  const line = text.match(format)?.[0]
  if (line === undefined) throw new Error(`no skill writes ${format}`)
  return line.trim().replaceAll('<YYYY-MM-DD>', '2026-12-20').replace(/<([^>]*)>/g, '$1')
}

test('reads the lines that planning-grill-plan and the workflow file rule write', () => {
  const entry = written(skill('plugins/lucid/skills/planning-grill-plan/SKILL.md'), /^ *- .*Open: .*$/m)
  const mark = written(skill('shared/references/workflow-files.md'), /Superseded on <[^>]*>: <[^>]*>/)
  expect(open(plan(entry))?.body).toEqual(['a question that is still to ask'])
  expect(open(plan(`${entry} ${mark}`))?.body).toEqual([])
})

test('reads a Mission that is dropped in the form of the workflow file rule', () => {
  const rule = skill('shared/references/workflow-files.md')
  const status = rule.match(/`(status: dropped)`/)?.[1] ?? '', entry = written(rule, /- <YYYY-MM-DD>: Dropped, because <[^>]*>/)
  const parts = readMission([{ name: 'mission.md', text: `---\n${status}\nnext: none\n---\n# A goal\n\n## Log\n\n${entry}\n` }])
  expect(parts?.slice(1)).toEqual([
    { title: 'Next step', body: ['You gave up this Mission. Its files are still there.'] },
    { title: 'Latest log entry', body: ["2026-12-20: Given up, because the user's reason"] },
  ])
})

test('reads the lines that exploring-pursue-goal writes, and the script counts the same questions', () => {
  const text = skill('plugins/lucid/skills/exploring-pursue-goal/SKILL.md')
  const line = (tag: string) => written(text, new RegExp(`(?<=\`)${tag}: <[^\`]*(?=\`)`))
  const file = (...lines: string[]) => ({ name: 'exploration-x.md', text: `---\nstatus: open\nupdated: 2026-01-02\nnext: answer them\n---\n${lines.join('\n')}\n` })
  const asked = [line('Goal'), line('Round'), line('Question'), line('Evidence')]
  expect(readMission([main, file(...asked)])).toEqual([
    { title: 'Goal', body: ['Heading goal'] },
    { title: 'Round', body: ['1 of at most 3'] },
    { title: 'Next step', body: ['answer them'] },
    { title: 'Open questions (1)', body: ['question'] },
    { title: 'Latest evidence', body: ['claim, source'] },
  ])
  const root = mkdtempSync(join(tmpdir(), 'mission-count-'))
  try {
    writeFileSync(join(root, 'mission.md'), main.text)
    for (const [closing, count] of [[[], '1 question'], [['Answered'], '0 questions'], [['Decision'], '0 questions'], [['Assumed'], '0 questions']] as const) {
      const log = file(...asked, ...closing.map(line))
      writeFileSync(join(root, log.name), log.text.replace('Round: number', 'Round: 1'))
      expect(statusLine(root, 'Explore')).toContain(`round 1 of at most 3 · ${count} open`)
      expect(open(log)?.title).toBe(`Open questions (${count[0]})`)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('an open exploration comes before the expedition that it took over, and a finished one says so', () => {
  const next = { name: 'exploration-x.md', text: '---\nstatus: open\nupdated: 2026-12-22\nnext: answer them\n---\nRound: 1\nQuestion: q?\n' }
  const old = { ...log, text: log.text.replace('status: open', 'status: done') }
  expect(open(old, next)?.body).toEqual(['q?'])
  const over = { ...next, text: next.text.replace('status: open', 'status: done') }
  expect(readMission([main, old, over])?.find(part => part.title === 'Next step')?.body).toEqual(['The exploration is finished.', 'start an expedition'])
})

test('reads the conditions that dream-elicit-goal writes', () => {
  const text = skill('plugins/lucid/skills/dream-elicit-goal/references/dream-file.md')
  const lines = [written(text, /^ *## What would have to be true$/m), written(text, /^ *2\. .*Unchecked\.$/m)]
  expect(open({ name: 'dream-x.md', text: lines.join('\n\n') })?.body).toEqual(['condition.'])
})

test('finds what the script saved of a critique, a premortem, a problem and options, in both layouts', () => {
  const root = mkdtempSync(join(tmpdir(), 'mission-pane-'))
  try {
    for (const layout of ['new', 'flat']) {
      const mission = join(root, layout), index = join(mission, 'mission.md')
      mkdirSync(mission)
      if (layout === 'flat') writeFileSync(index, '---\nstatus: open\nupdated: 2026-01-02\nnext: go on\n---\n\n# G\n\n## Repos\n\n- none\n\n## Log\n\n- 2026-01-02: Opened\n')
      for (const name of ['critique-a.md', 'premortem-a.md', 'problem-a.md', 'options-a.md']) {
        const { code, lines } = save(parse(join(mission, name), `goal: G\nstatus: done\nnext: go on from ${name}\nlog: Looked closer\n\nThe result`))
        expect({ code, lines }).toMatchObject({ code: 0 })
        const text = readFileSync(index, 'utf8')
        const files = placesOf(text).flatMap(at => existsSync(join(mission, at)) ? readdirSync(join(mission, at)).filter(one => one.endsWith('.md')).map(one => ({ name: `${at}${one}`, text: readFileSync(join(mission, at, one), 'utf8') })) : [])
        expect(files.map(f => f.name)).toContain(layout === 'new' ? `planning/${name}` : name)
        const parts = readMission(files)
        expect(parts?.find(part => part.title === 'Next step')?.body).toEqual([`go on from ${name}`])
        expect(parts?.find(part => part.title === 'Latest log entry')?.body[0]).toEndWith(`Looked closer (${name})`)
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('finds the Mission files that a tool call names', () => {
  const files = (input: object) => missionFiles(input, '/h').map(f => `${f.folder}|${f.name}`)
  expect(files({ file_path: '/h/my missions/x/mission.md' })).toEqual(['/h/my missions/x|mission.md'])
  expect(files({ file_path: 'C:\\Users\\k\\missions\\x\\plan.md' })).toEqual(['C:/Users/k/missions/x|plan.md'])
  // The folder itself too, because an old Mission can have such a name. Only one of the two holds a mission.md.
  for (const at of ['tickets', 'building/tickets', 'planning/decisions', 'research/sources', 'research', 'planning', 'building', 'artifacts', 'handoffs'])
    expect(files({ file_path: `/h/x/${at}/a.md` })).toEqual([`/h/x/${at}|a.md`, '/h/x|a.md'])
  expect(files({ file_path: '/h/x/worktrees/shop/plan.md' })).toEqual(['/h/x/worktrees/shop|plan.md'])
  expect(files({ command: `cat ~/a/mission.md "$HOME/b c/plan.md" '/d e/mission.md' \${HOME}/f\\ g/map.md>/dev/null` }))
    .toEqual(['/h/a|mission.md', '/h/b c|plan.md', '/d e|mission.md', '/h/f g|map.md'])
  // Not known without running the command: globs, other variables, a tilde in quotes, relative paths.
  expect(files({ command: `cat ~/*/mission.md $M/mission.md "~/a/mission.md" a/mission.md ~/{a,b}/mission.md` })).toEqual([])
  // The text of a heredoc is content, not a path.
  expect(files({ command: `cat > ~/a/plan.md <<'EOF'\nsee /h/b/plan.md, it's old\nEOF` })).toEqual(['/h/a|plan.md'])
  expect(missionFiles({ command: 'cat $HOME/a/mission.md ~/a/mission.md' }, undefined)).toEqual([])
})
