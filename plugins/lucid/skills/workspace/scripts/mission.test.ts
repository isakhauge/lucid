// The script that opens a Mission, on real repos in temporary folders whose names hold spaces.
import { afterAll, describe, expect, test } from 'bun:test'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse, save } from './mission.ts'

// These tests can run inside a session of Claude Code, which has an ID of its own.
for (const name of ['LUCID_SESSION_ID', 'CLAUDE_CODE_SESSION_ID']) delete process.env[name]
const SCRIPT = join(import.meta.dir, 'mission.ts')
const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'mission ')))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5 }))
writeFileSync(join(root, 'gitconfig'), '[user]\n\tname = Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n')
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))), GIT_CONFIG_GLOBAL: join(root, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' }
const git = (at: string, ...args: string[]) => {
  const { status, stdout, stderr } = spawnSync('git', args, { cwd: at, encoding: 'utf8', env })
  if (status !== 0) throw new Error(`git ${args.join(' ')}: ${stderr}`)
  return stdout.trimEnd()
}
const plain = (path: string) => path.replaceAll('\\', '/')
const read = (...path: string[]) => readFileSync(join(...path), 'utf8')

/** A repo with one commit and an ignored `.env`. Each case copies one, because every call of git is slow on Windows. */
function repoWith(name: string, files: string[]) {
  const at = join(root, name)
  mkdirSync(at)
  git(at, 'init', '-q', '--template=')
  // In the repo, because the script does not read GIT_CONFIG_GLOBAL and Git for Windows sets it to true.
  git(at, 'config', 'core.autocrlf', 'false')
  for (const file of files) writeFileSync(join(at, file), 'one\n')
  writeFileSync(join(at, '.gitignore'), '.env\n')
  git(at, 'add', '-A')
  git(at, 'commit', '-qm', 'Start')
  writeFileSync(join(at, '.env'), 'KEY=x\n')
  return at
}
const SMALL = repoWith('small', ['a.txt'])

let count = 0
/** A copy of that repo, and a home for Missions that does not exist yet. */
function setup(from = SMALL) {
  const at = join(root, `case ${++count}`), shop = join(at, 'my shop'), home = join(at, 'the home', 'missions'), mission = join(home, 'late-orders')
  cpSync(from, shop, { recursive: true })
  return { at, shop, home, mission, tree: join(mission, 'worktrees', 'my shop') }
}
/** Every file below a folder with its text, without what git keeps for itself. */
const everything = (at: string) => existsSync(at) ? Object.fromEntries(readdirSync(at, { recursive: true, withFileTypes: true }).filter(one => one.isFile() && !/[\\/]\.git([\\/]|$)/.test(one.parentPath)).map(one => [join(one.parentPath, one.name), read(one.parentPath, one.name)])) : {}

const TODAY = '2026-03-04'
type Names = Record<string, string>
const text = (names: Names, body = '') => `${Object.entries(names).map(([name, value]) => `${name}: ${value}`).join('\n')}\n\n${body}\n`
const run = (file: string, names: Names, body = '', today = TODAY, session = '') => {
  const { code, lines } = save(parse(file, text(names, body)), { today, session })
  return { code, out: lines.map(plain).join('\n') }
}
const OPEN = { goal: 'Late orders stand out', next: 'mark them' }
/** A Mission from before `layout: 2`. */
const flat = (mission: string) => {
  mkdirSync(mission, { recursive: true })
  writeFileSync(join(mission, 'mission.md'), '---\nstatus: open\nupdated: 2026-01-02\nnext: go on\n---\n\n# Late orders stand out\n\n## Repos\n\n- none\n\n## Log\n\n- 2026-01-02: Opened the Mission\n')
}
const RESULT = { status: 'done', next: 'fix it', log: 'Found the cause' }

describe('a result', () => {
  test('opens the Mission and is saved in the form of the reference, without a repo', () => {
    const { at, mission } = setup()
    const folder = join(at, 'no repo')
    mkdirSync(folder)
    const { code, out } = run(join(mission, 'diagnosis-late.md'), { ...OPEN, ...RESULT, repo: folder }, '# Cause\n\nA $1 `x` and "quotes".')
    expect(code).toBe(0)
    expect(out).toBe(`saved: ${plain(mission)}/research/diagnosis-late.md, done\nopened: ${plain(mission)}/mission.md`)
    expect(read(mission, 'research', 'diagnosis-late.md')).toBe('---\nstatus: done\nupdated: 2026-03-04\nnext: fix it\n---\n\n# Cause\n\nA $1 `x` and "quotes".\n')
    expect(read(mission, 'mission.md')).toBe(`---\nstatus: open\nupdated: 2026-03-04\nnext: fix it\nlayout: 2\n---\n\n# Late orders stand out\n\n## Repos\n\n- ${plain(folder)}\n\n## Log\n\n- 2026-03-04: Found the cause (diagnosis-late.md)\n`)
  })

  test('records the main checkout and the branch, and makes no worktree', () => {
    const { shop, mission } = setup()
    git(shop, 'worktree', 'add', '-q', '-b', 'other', join(shop, '..', 'linked'))
    expect(run(join(mission, 'plan.md'), { ...OPEN, ...RESULT, repo: join(shop, '..', 'linked') }, 'A plan').code).toBe(0)
    expect(read(mission, 'mission.md')).toContain(`- ${plain(shop)}, branch \`main\`\n`)
    expect(git(shop, 'worktree', 'list').split('\n')).toHaveLength(2)
  })

  test('in a Mission that is open adds its lines, and changes no other', () => {
    const { shop, mission } = setup()
    run(join(mission, 'plan.md'), { ...OPEN, ...RESULT, repo: shop }, 'A plan')
    const before = read(mission, 'mission.md')
    const { out } = run(join(mission, 'research-x.md'), { ...RESULT, next: 'write $& it', log: 'Read the docs', repo: shop }, 'Facts', '2026-03-09')
    expect(out).toContain('updated: ')
    expect(read(mission, 'mission.md')).toBe(before.replace('updated: 2026-03-04', 'updated: 2026-03-09').replace('next: fix it', () => 'next: write $& it') + '- 2026-03-09: Read the docs (research-x.md)\n')
  })

  test('with a date before its line for the log gives that line one date, also on another day', () => {
    const { shop, mission } = setup()
    const save = (day: string) => run(join(mission, 'plan.md'), { ...OPEN, ...RESULT, log: `${TODAY}: Offered four goals`, repo: shop }, 'A plan', day)
    save(TODAY)
    save('2026-03-05')
    expect(read(mission, 'mission.md')).toEndWith(`## Log\n\n- ${TODAY}: Offered four goals (plan.md)\n`)
    // An earlier day says something, so it stays.
    run(join(mission, 'mission.md'), { log: '2026-03-01: Called the bank' }, '', TODAY)
    expect(read(mission, 'mission.md')).toEndWith(`- ${TODAY}: 2026-03-01: Called the bank\n`)
  })

  test('twice changes nothing the second time, also on another day', () => {
    const { at, shop, mission } = setup()
    const once = () => run(join(mission, 'plan.md'), { ...OPEN, ...RESULT, repo: shop, 'new-branch': 'late', from: 'main' }, 'A plan', count++ % 2 ? TODAY : '2026-03-05')
    expect(once().code).toBe(0)
    const before = everything(at)
    const { code, out } = once()
    expect(code).toBe(0)
    expect(out.split('\n').filter(line => !line.startsWith('kept: '))).toEqual([])
    expect(everything(at)).toEqual(before)
  })

  test('never goes over a file, a link or another goal', () => {
    const { at, mission } = setup()
    run(join(mission, 'plan.md'), { ...OPEN, ...RESULT }, 'A plan')
    if (process.platform !== 'win32') symlinkSync(join(at, 'nowhere'), join(mission, 'planning', 'dream-linked.md'))
    const before = everything(at)
    expect(run(join(mission, 'plan.md'), RESULT, 'Another plan').out).toMatch(/^refused: .*plan\.md exists already with another content.* Nothing was changed\.$/)
    if (process.platform !== 'win32') expect(run(join(mission, 'dream-linked.md'), RESULT, 'x').out).toContain('exists already')
    expect(run(join(mission, 'map.md'), { ...RESULT, goal: 'Something else' }, 'x').out).toContain('belongs to another goal: Late orders stand out')
    expect(everything(at)).toEqual(before)
  })

  test('goes in no Mission that is dropped or done, or that is not there', () => {
    const { mission, home } = setup()
    expect(run(join(mission, 'plan.md'), RESULT, 'x').out).toContain('there is no Mission in')
    expect(existsSync(mission)).toBe(false)
    run(join(mission, 'mission.md'), OPEN)
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace('status: open', 'status: dropped'))
    expect(run(join(mission, 'plan.md'), RESULT, 'x').out).toContain('the Mission is dropped')
    expect(readdirSync(mission)).toEqual(['mission.md'])
    expect(read(home, '.lock')).toBe('')
  })

  test('leaves the next step to the open tickets', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    mkdirSync(join(mission, 'building', 'tickets'), { recursive: true })
    writeFileSync(join(mission, 'building', 'tickets', '01-a.md'), '---\nstatus: open\n---\n')
    run(join(mission, 'plan.md'), RESULT, 'x')
    expect(read(mission, 'mission.md')).toContain('next: take the next ready ticket, or check the goal when none is open\n')
  })

  test('keeps the line ends of Windows, and refuses a mission.md of another form', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replaceAll('\n', '\r\n'))
    run(join(mission, 'plan.md'), RESULT, 'x')
    expect(read(mission, 'mission.md').replaceAll('\r\n', '')).not.toContain('\n')
    expect(read(mission, 'mission.md')).toContain('Found the cause (plan.md)\r\n')
    writeFileSync(join(mission, 'mission.md'), '# Notes of my own\n')
    expect(run(join(mission, 'map.md'), RESULT, 'x').out).toContain('does not have the form')
    expect(read(mission, 'mission.md')).toBe('# Notes of my own\n')
  })
})

describe('a worktree', () => {
  const WORK = { ...OPEN, 'new-branch': 'late', from: 'main' }

  test('comes from the start, and the checkout stays as it is, with its uncommitted changes', () => {
    const { shop, mission, tree } = setup()
    writeFileSync(join(shop, 'a.txt'), 'changed\n')
    writeFileSync(join(shop, 'new.txt'), 'new\n')
    git(shop, 'add', 'new.txt')
    const before = { files: everything(shop), state: git(shop, 'status', '--porcelain'), branch: git(shop, 'branch', '--show-current') }
    const { code, out } = run(join(mission, 'mission.md'), { ...WORK, repo: shop })
    expect(code).toBe(0)
    expect(out).toMatch(/^made: the worktree .*late-orders\/worktrees\/my shop, on the new branch `late`, from main \([0-9a-f]{7}\)\n/)
    expect(out).toContain(`note: uncommitted changes stay in ${plain(shop)}: a.txt, new.txt`)
    expect(out).toContain('the worktree does not have them: .env')
    expect({ files: everything(shop), state: git(shop, 'status', '--porcelain'), branch: git(shop, 'branch', '--show-current') }).toEqual(before)
    // With the line ends that the user's git writes, such as on Windows.
    expect(read(tree, 'a.txt').replaceAll('\r\n', '\n')).toBe('one\n')
    expect(git(tree, 'branch', '--show-current')).toBe('late')
    expect(read(mission, 'mission.md')).toContain(`- ${plain(shop)}, branch \`late\`, worktree ${plain(tree)}\n`)
  })

  test('refuses a new branch whose name is taken, and goes on with it when told so', () => {
    const { at, shop, mission, tree } = setup()
    git(shop, 'branch', 'late')
    const before = everything(at)
    expect(run(join(mission, 'mission.md'), { ...WORK, repo: shop }).out).toMatch(/^refused: the branch `late` exists already.* Nothing was changed\.$/)
    expect(existsSync(mission)).toBe(false)
    expect(Object.keys(everything(at)).filter(path => !path.endsWith('.lock'))).toEqual(Object.keys(before))
    expect(run(join(mission, 'mission.md'), { ...OPEN, branch: 'late', repo: shop }).code).toBe(0)
    expect(git(tree, 'branch', '--show-current')).toBe('late')
  })

  test('refuses a branch that is checked out elsewhere, that is missing, a wrong name and a wrong start', () => {
    const { shop, mission } = setup()
    const why = (names: Names) => { const { code, out } = run(join(mission, 'mission.md'), { ...OPEN, repo: shop, ...names }); expect(code).toBe(1); return out }
    expect(why({ branch: 'main' })).toContain(`the branch \`main\` is checked out in ${plain(shop)}`)
    expect(why({ branch: 'gone' })).toContain('no branch `gone`')
    expect(why({ 'new-branch': '-f', from: 'main' })).toContain('is no name for a branch')
    expect(why({ 'new-branch': 'a..b', from: 'main' })).toContain('is no name for a branch')
    expect(why({ 'new-branch': 'late', from: 'v9' })).toContain('no commit `v9`')
    expect(why({ 'new-branch': 'late', from: '--force' })).toContain('no commit `--force`')
    expect(existsSync(mission)).toBe(false)
    expect(git(shop, 'branch', '--list')).toBe('* main')
  })

  test('refuses a folder without git, and a repo without a commit', () => {
    const { at, mission } = setup()
    const empty = join(at, 'empty')
    mkdirSync(empty)
    expect(run(join(mission, 'mission.md'), { ...WORK, repo: empty }).out).toContain('there is no git repo in')
    expect(run(join(mission, 'mission.md'), { ...WORK, repo: join(at, 'missing') }).out).toContain('does not exist')
    git(empty, 'init', '-q')
    expect(run(join(mission, 'mission.md'), { ...WORK, repo: empty }).out).toContain('no commit `main`')
    expect(existsSync(mission)).toBe(false)
  })

  test('takes the longer name when the short one is taken or, in a flat Mission, belongs to it', () => {
    const { at, shop, mission } = setup()
    flat(mission)
    run(join(mission, 'mission.md'), { ...WORK, repo: shop })
    expect(run(join(mission, 'mission.md'), { 'new-branch': 'fix/two', from: 'main', repo: shop }).out).toContain('/my shop-fix-two, on the new branch')
    const other = join(at, 'Artifacts')
    git(at, 'clone', '-q', shop, other)
    expect(run(join(mission, 'mission.md'), { 'new-branch': 'late', from: 'main', repo: other }).out).toContain('/Artifacts-late, on the new branch')
  })

  test('is made although a hook of the repo fails, and sets no branch to push to', () => {
    const { at, shop, mission, tree } = setup()
    const clone = join(at, 'clone')
    git(at, 'clone', '-q', shop, clone)
    if (process.platform !== 'win32') {
      writeFileSync(join(clone, '.git', 'hooks', 'post-checkout'), '#!/bin/sh\necho no >&2\nexit 1\n')
      chmodSync(join(clone, '.git', 'hooks', 'post-checkout'), 0o755)
    }
    const { code, out } = run(join(mission, 'mission.md'), { ...WORK, from: 'origin/main', repo: clone })
    expect(code).toBe(0)
    expect(out).toContain('made: ')
    if (process.platform !== 'win32') expect(out).toContain('reported a failure')
    expect(git(clone, 'config', '--get-regexp', '^branch\\.').includes('branch.late')).toBe(false)
    expect(existsSync(tree)).toBe(false)
  })

  test('says so when its folder is gone, and leaves what git knows', () => {
    const { shop, mission, tree } = setup()
    run(join(mission, 'mission.md'), { ...WORK, repo: shop })
    rmSync(tree, { recursive: true, maxRetries: 5 })
    expect(run(join(mission, 'mission.md'), { branch: 'late', repo: shop }).out).toContain('its folder is gone')
    expect(git(shop, 'worktree', 'list', '--porcelain')).toContain('refs/heads/late')
  })
})

describe('a new Mission', () => {
  const NEW = { goal: 'Orders ship faster', next: 'measure' }

  test('is refused once while one of the same repo is open, with the goal of each, and opens when the goal is new', () => {
    const { at, shop, home, mission } = setup()
    const linked = join(at, 'linked')
    run(join(mission, 'mission.md'), { ...OPEN, repo: shop })
    git(shop, 'worktree', 'add', '-q', '-b', 'other', linked)
    const before = everything(at)
    const { code, out } = run(join(home, 'fast', 'plan.md'), { ...NEW, ...RESULT, repo: linked }, 'A plan')
    expect(code).toBe(1)
    expect(out.split('\n')[0]).toBe(`note: open is ${plain(mission)}, for the goal: Late orders stand out`)
    expect(out).toMatch(/refused: .*give its path and leave `goal:` out.*`new-goal: yes`.*without a question to the user\. Nothing was changed\.$/)
    expect(everything(at)).toEqual(before)
    // It joins the one that is there,
    expect(run(join(mission, 'plan.md'), { ...RESULT, repo: shop }, 'A plan').code).toBe(0)
    // or confirms, and then the same request twice changes nothing.
    const confirmed = () => run(join(home, 'fast', 'plan.md'), { ...NEW, ...RESULT, 'new-goal': 'yes', repo: shop }, 'A plan')
    expect(confirmed().out).toContain('opened: ')
    expect(confirmed().out).not.toMatch(/^(?!kept: )/m)
  })

  test('opens at once when the repo has no Mission', () => {
    const { at, shop, home, mission } = setup()
    const other = join(at, 'other folder')
    mkdirSync(other)
    run(join(mission, 'mission.md'), { ...OPEN, repo: other })
    mkdirSync(join(home, 'no mission'))
    writeFileSync(join(home, 'a file.md'), 'x')
    expect(run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop }).out).toBe(`opened: ${plain(home)}/fast/mission.md`)
  })

  test('is compared by folder without git, and without a repo with those that have none', () => {
    const { at, shop, home, mission } = setup()
    const folder = join(at, 'no repo')
    mkdirSync(folder)
    run(join(mission, 'mission.md'), { ...OPEN, repo: folder })
    expect(run(join(home, 'fast', 'mission.md'), { ...NEW, repo: folder }).out).toContain('note: open is')
    expect(run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop }).code).toBe(0)
    expect(run(join(home, 'third', 'mission.md'), NEW).code).toBe(0)
    expect(run(join(home, 'fourth', 'mission.md'), NEW).out).toContain(`note: open is ${plain(home)}/third, `)
  })

  test('finds an old flat one, also with several branches, and one whose line a person wrote in quotes', () => {
    const { shop, home, mission } = setup()
    flat(mission)
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace('- none', `- \`${plain(shop)}\`, branch \`main\`\n- ${plain(shop)}, branch \`late\`, worktree /gone. Removed on 2026-01-03`))
    const { out } = run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop })
    expect(out.match(/note: open is/g)).toHaveLength(1)
  })

  describe('beside an open one that names', () => {
    /** Whether the script lists a Mission whose "Repos" names `place`, when a new one is opened for `repo`. */
    const isListed = (home: string, place: string, repo: string) => {
      const mission = join(home, 'old')
      flat(mission)
      writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace('- none', `- ${plain(place)}`))
      const { code, out } = run(join(home, 'fast', 'mission.md'), { ...NEW, repo })
      expect(out.includes('note: open is')).toBe(code === 1)
      return code === 1
    }
    const inner = (at: string) => { mkdirSync(at, { recursive: true }); return at }

    test('a folder inside the repo, also one that is gone, is refused', () => {
      const { shop, home } = setup()
      expect(isListed(home, inner(join(shop, 'docs', 'menu')), shop)).toBe(true)
      expect(isListed(home, join(shop, 'gone'), shop)).toBe(true)
    })

    test('the repo or another folder in it is refused, when the request names a folder in the repo', () => {
      const { shop, home } = setup()
      const docs = inner(join(shop, 'docs'))
      expect(isListed(home, shop, docs)).toBe(true)
      expect(isListed(home, inner(join(shop, 'src')), docs)).toBe(true)
    })

    test('a worktree of the repo, or a folder in one, is refused, from each checkout', () => {
      const { at, shop, home } = setup()
      const linked = join(at, 'linked')
      git(shop, 'worktree', 'add', '-q', '-b', 'other', linked)
      const docs = inner(join(linked, 'docs'))
      for (const place of [linked, docs]) for (const repo of [shop, linked]) expect(isListed(home, place, repo)).toBe(true)
    })

    test('a repo inside the folder of the repo, or the one around it, opens at once', () => {
      const { shop, home } = setup()
      const lib = inner(join(shop, 'vendor', 'lib'))
      git(lib, 'init', '-q')
      git(lib, 'commit', '-qm', 'Start', '--allow-empty')
      expect(isListed(home, lib, shop)).toBe(false)
      rmSync(join(home, 'fast'), { recursive: true })
      expect(isListed(home, inner(join(lib, 'src')), shop)).toBe(false)
      rmSync(join(home, 'fast'), { recursive: true })
      expect(isListed(home, shop, lib)).toBe(false)
    })

    test('a folder whose name only starts alike opens at once', () => {
      const { shop, home } = setup()
      expect(isListed(home, inner(`${shop}-two`), shop)).toBe(false)
      rmSync(join(home, 'fast'), { recursive: true })
      expect(isListed(home, `${shop}-gone`, shop)).toBe(false)
    })

    test('a folder around the working folder opens at once without a repo', () => {
      const { at, home } = setup()
      const notes = inner(join(at, 'notes'))
      expect(isListed(home, notes, inner(join(notes, 'party')))).toBe(false)
      rmSync(join(home, 'fast'), { recursive: true })
      expect(isListed(home, join(notes, 'party'), notes)).toBe(false)
    })

    test.skipIf(process.platform === 'win32')('a link to the repo, or to a folder in it, is refused', () => {
      const { at, shop, home } = setup()
      inner(join(shop, 'docs'))
      symlinkSync(shop, join(at, 'link'))
      symlinkSync(join(shop, 'docs'), join(at, 'link to docs'))
      for (const place of [join(at, 'link'), join(at, 'link', 'docs'), join(at, 'link to docs')]) expect(isListed(home, place, shop)).toBe(true)
      expect(isListed(home, shop, join(at, 'link', 'docs'))).toBe(true)
    })
  })

  test('is not new when its folder holds work already', () => {
    const { shop, home, mission } = setup()
    run(join(mission, 'mission.md'), { ...OPEN, repo: shop })
    mkdirSync(join(home, 'fast'))
    writeFileSync(join(home, 'fast', 'plan.md'), 'x')
    expect(run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop }).code).toBe(0)
    mkdirSync(join(home, 'empty', 'research'), { recursive: true })
    expect(run(join(home, 'empty', 'mission.md'), { ...NEW, repo: shop }).code).toBe(1)
  })
})

describe('the sessions', () => {
  const A = '11111111-2222-4333-8444-555555555555', B = 'aaaaaaaa-2222-4333-8444-555555555555'

  test('stand in mission.md once each, with the date of the latest work, the newest last, above the log', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN, '', TODAY, A)
    expect(read(mission, 'mission.md')).toEndWith(`## Repos\n\n- none\n\n## Sessions\n\n- 2026-03-04: ${A}\n\n## Log\n\n- 2026-03-04: Opened the Mission\n`)
    run(join(mission, 'plan.md'), RESULT, 'x', '2026-03-05', A)
    const { out } = run(join(mission, 'mission.md'), {}, '', '2026-03-06', B)
    expect(out).toBe(`updated: ${plain(mission)}/mission.md: this session`)
    expect(read(mission, 'mission.md')).toContain(`## Sessions\n\n- 2026-03-05: ${A}\n- 2026-03-06: ${B}\n\n## Log\n`)
    const before = read(mission, 'mission.md')
    expect(run(join(mission, 'mission.md'), {}, '', '2026-03-06', B).out).toStartWith('kept: ')
    expect(read(mission, 'mission.md')).toBe(before)
    // To look at a Mission is no work, so the date of the Mission stays.
    expect(before).toContain('updated: 2026-03-05\n')
    run(join(mission, 'mission.md'), {}, '', '2026-03-07', A)
    expect(read(mission, 'mission.md')).toContain(`## Sessions\n\n- 2026-03-06: ${B}\n- 2026-03-07: ${A}\n\n## Log\n`)
  })

  test('are named to one that starts on the same day, once', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN, '', '2026-03-03', A)
    const start = (session: string) => run(join(mission, 'mission.md'), {}, '', TODAY, session).out
    expect(start(B)).not.toContain('another session')
    expect(start(A)).toContain(`note: another session is on this Mission today too: ${B}`)
    expect(start(A)).not.toContain('another session')
  })

  test('join an old flat Mission, which keeps the rest of its text', () => {
    const { mission } = setup()
    flat(mission)
    const before = read(mission, 'mission.md')
    run(join(mission, 'mission.md'), {}, '', '2026-01-02', A)
    expect(read(mission, 'mission.md')).toBe(before.replace('## Log', `## Sessions\n\n- 2026-01-02: ${A}\n\n## Log`))
  })

  test('are left out without an ID, and when a request is refused', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const before = read(mission, 'mission.md')
    expect(before).not.toContain('Sessions')
    for (const none of ['', 'two words', 'a\n## Log', 'x'.repeat(65)]) expect(run(join(mission, 'mission.md'), {}, '', TODAY, none).out).toStartWith('kept: ')
    run(join(mission, 'nonsense.md'), RESULT, 'x', TODAY, A)
    expect(read(mission, 'mission.md')).toBe(before)
  })

  test('come from the variable of Claude Code, also without any lines on the standard input', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const { status, stdout } = spawnSync('bun', ['--cwd=/', SCRIPT, join(mission, 'mission.md')], { input: '', encoding: 'utf8', env: { ...env, LUCID_SESSION_ID: A } })
    expect({ status, out: stdout.trim() }).toEqual({ status: 0, out: `updated: ${plain(mission)}/mission.md: this session` })
    expect(read(mission, 'mission.md')).toMatch(new RegExp(`: ${A}$`, 'm'))
  })
})

describe('a Mission that goes on after its end', () => {
  /** A Mission with a plan, whose status and next step a session set by hand. */
  const ended = (mission: string, status: string) => {
    run(join(mission, 'plan.md'), { ...OPEN, ...RESULT }, 'A plan')
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace('status: open', `status: ${status}`).replace('next: fix it', 'next: none') + `- 2026-03-04: Ended\n`)
    return read(mission, 'mission.md')
  }
  const AGAIN = { 'open-again': 'the cause was another one', next: 'look again' }

  test('is opened again with the reason, done or dropped, and the same request twice changes nothing', () => {
    for (const status of ['done', 'dropped']) {
      const { mission } = setup(), before = ended(mission, status)
      const again = () => run(join(mission, 'mission.md'), AGAIN, '', '2026-03-09')
      expect(again().out).toBe(`updated: ${plain(mission)}/mission.md: the status, a line in the log, the next step`)
      const after = before.replace(`status: ${status}`, 'status: open').replace('updated: 2026-03-04', 'updated: 2026-03-09').replace('next: none', 'next: look again') + '- 2026-03-09: Opened again, because the cause was another one\n'
      expect(read(mission, 'mission.md')).toBe(after)
      expect(again()).toEqual({ code: 0, out: `kept: ${plain(mission)}/mission.md, which says all this already` })
      expect(read(mission, 'mission.md')).toBe(after)
    }
  })

  test('takes a result in the same step, and logs each time it is opened again', () => {
    const { mission } = setup()
    ended(mission, 'done')
    expect(run(join(mission, 'research-x.md'), { ...RESULT, ...AGAIN }, 'Facts').code).toBe(0)
    expect(read(mission, 'mission.md')).toEndWith('- 2026-03-04: Opened again, because the cause was another one\n- 2026-03-04: Found the cause (research-x.md)\n')
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace('status: open', 'status: dropped'))
    run(join(mission, 'mission.md'), AGAIN, '', '2026-03-09')
    expect(read(mission, 'mission.md').match(/Opened again, because/g)).toHaveLength(2)
  })

  test('is refused when it is open, and when there is none', () => {
    const { at, home, mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const before = everything(at)
    expect(run(join(mission, 'mission.md'), AGAIN).out).toMatch(/^refused: the Mission is open already.* Nothing was changed\.$/)
    expect(run(join(home, 'new', 'mission.md'), { ...OPEN, ...AGAIN }).out).toContain('there is no Mission in')
    expect(everything(at)).toEqual(before)
  })
})

describe('another goal', () => {
  const OTHER = { goal: 'Late orders are rare', 'change-goal': 'marks help nobody', next: 'find out why they are late' }

  test('takes the place of the old one, which stays in the log, and twice changes nothing', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const before = read(mission, 'mission.md')
    const change = () => run(join(mission, 'mission.md'), OTHER)
    expect(change().out).toBe(`updated: ${plain(mission)}/mission.md: the goal, a line in the log, the next step`)
    const after = before.replace('# Late orders stand out', '# Late orders are rare').replace('next: mark them', 'next: find out why they are late') + '- 2026-03-04: Goal changed, because marks help nobody. Before: Late orders stand out\n'
    expect(read(mission, 'mission.md')).toBe(after)
    expect(change()).toEqual({ code: 0, out: `kept: ${plain(mission)}/mission.md, which says all this already` })
    expect(read(mission, 'mission.md')).toBe(after)
  })

  test('goes in a Mission that has ended only when it is opened again, and in none that is not there', () => {
    const { home, mission } = setup()
    expect(run(join(home, 'new', 'mission.md'), OTHER).out).toContain('there is no Mission in')
    run(join(mission, 'mission.md'), OPEN)
    expect(run(join(mission, 'mission.md'), { ...OTHER, goal: OPEN.goal }).out).toContain('has this goal already')
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace('status: open', 'status: done'))
    expect(run(join(mission, 'mission.md'), OTHER).out).toContain('with `open-again: <reason>`')
    expect(run(join(mission, 'mission.md'), { ...OTHER, 'open-again': 'more to do' }).code).toBe(0)
    expect(read(mission, 'mission.md')).toMatch(/^status: open$[\s\S]*^# Late orders are rare$[\s\S]*Opened again, because more to do\n.*Goal changed, because marks help nobody/m)
  })
})

describe('what waits for the user', () => {
  const PICK = { ...RESULT, status: 'open', next: 'pick a goal', 'waits-for': 'you' }

  test('is said below the next step of the result and of the Mission, until the next one is set', () => {
    const { mission } = setup()
    run(join(mission, 'dream-a.md'), { ...OPEN, ...PICK }, 'Four goals')
    expect(read(mission, 'planning', 'dream-a.md')).toStartWith('---\nstatus: open\nupdated: 2026-03-04\nnext: pick a goal\nwaits-for: you\n---\n')
    expect(read(mission, 'mission.md')).toStartWith('---\nstatus: open\nupdated: 2026-03-04\nnext: pick a goal\nwaits-for: you\nlayout: 2\nphase: Dream\n---\n')
    expect(run(join(mission, 'dream-a.md'), { ...OPEN, ...PICK }, 'Four goals').out).not.toMatch(/^(?!kept: )/m)
    run(join(mission, 'mission.md'), {}, '', TODAY, 's1')
    expect(read(mission, 'mission.md')).toContain('waits-for: you\n')
    run(join(mission, 'plan.md'), RESULT, 'A plan')
    expect(read(mission, 'mission.md')).toStartWith('---\nstatus: open\nupdated: 2026-03-04\nnext: fix it\nlayout: 2\nphase: Plan\n---\n')
    run(join(mission, 'mission.md'), { next: 'choose the font', 'waits-for': 'you' })
    expect(read(mission, 'mission.md')).toContain('\nnext: choose the font\nwaits-for: you\nlayout: 2\n')
  })

  test('comes before the open tickets', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    mkdirSync(join(mission, 'building', 'tickets'), { recursive: true })
    writeFileSync(join(mission, 'building', 'tickets', '01-a.md'), '---\nstatus: open\n---\n')
    run(join(mission, 'dream-a.md'), PICK, 'Four goals')
    expect(read(mission, 'mission.md')).toContain('\nnext: pick a goal\nwaits-for: you\n')
    run(join(mission, 'mission.md'), { next: 'plan it' })
    expect(read(mission, 'mission.md')).toMatch(/\nnext: take the next ready ticket, .*\nlayout: 2\n/)
  })
})

describe('a new Mission beside others that are not open', () => {
  const NEW = { goal: 'Orders ship faster', next: 'measure' }
  const ended = (home: string, name: string, goal: string, repo: string, status = 'done', updated = '2026-02-01') => {
    run(join(home, name, 'mission.md'), { goal, next: 'x', 'new-goal': 'yes', repo })
    writeFileSync(join(home, name, 'mission.md'), read(home, name, 'mission.md').replace('status: open', `status: ${status}`).replace(/^updated: .*$/m, `updated: ${updated}`))
  }

  test('is refused once, with the goals of those that ended, the most alike first', () => {
    const { at, shop, home } = setup()
    ended(home, 'speed', 'Orders ship in a day', shop, 'dropped')
    ended(home, 'm1', 'Goal 1', shop)
    for (const n of [2, 3, 4, 5, 6]) {
      mkdirSync(join(home, `m${n}`))
      writeFileSync(join(home, `m${n}`, 'mission.md'), read(home, 'm1', 'mission.md').replace('updated: 2026-02-01', `updated: 2026-02-0${n}`).replace('# Goal 1', `# Goal ${n}`))
    }
    const before = everything(at)
    const { code, out } = run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop })
    expect(code).toBe(1)
    expect(out.split('\n').slice(0, 6)).toEqual([
      `note: dropped on 2026-02-01 is ${plain(home)}/speed, for the goal: Orders ship in a day`,
      ...[6, 5, 4, 3].map(n => `note: done on 2026-02-0${n} is ${plain(home)}/m${n}, for the goal: Goal ${n}`),
      'note: 2 more of this repo have ended: m2, m1',
    ])
    expect(out).toMatch(/refused: .*`open-again: <reason>`.*`new-goal: yes`/)
    expect(everything(at)).toEqual(before)
    expect(run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop, 'new-goal': 'yes' }).code).toBe(0)
  })

  test('is refused once when a mission.md cannot be read, unless that one plainly names another repo', () => {
    const { at, shop, home, mission } = setup()
    const other = join(at, 'other folder')
    mkdirSync(other)
    run(join(mission, 'mission.md'), { ...OPEN, repo: shop })
    const whole = read(mission, 'mission.md')
    for (const damaged of ['', whole.slice(0, whole.indexOf(', branch')), '\0\0\0', whole.replace('status: open\n', '')]) {
      writeFileSync(join(mission, 'mission.md'), damaged)
      const { code, out } = run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop })
      expect(code).toBe(1)
      expect(out).toStartWith(`note: damaged is ${plain(mission)}/mission.md`)
      expect(read(mission, 'mission.md')).toBe(damaged)
    }
    writeFileSync(join(mission, 'mission.md'), whole.replace('status: open\n', '').replace(plain(shop), plain(other)))
    expect(run(join(home, 'fast', 'mission.md'), { ...NEW, repo: shop }).code).toBe(0)
  })

  test('is told what a damaged mission.md lacks, and how it is repaired', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const whole = read(mission, 'mission.md')
    writeFileSync(join(mission, 'mission.md'), whole.slice(0, whole.indexOf('## Log')))
    expect(run(join(mission, 'plan.md'), RESULT, 'x').out).toMatch(/^refused: .*does not have the form of a mission\.md: it lacks the part "Log"\. .*the `workspace` skill.* Nothing was changed\.$/)
  })
})

describe('a worktree that is damaged', () => {
  const WORK = { ...OPEN, 'new-branch': 'late', from: 'main' }
  const FILES = Array.from({ length: 20 }, (_, n) => `file ${n}.txt`), LARGE = repoWith('large', ['a.txt', ...FILES])
  const made = () => {
    const all = setup(LARGE)
    run(join(all.mission, 'mission.md'), { ...WORK, repo: all.shop })
    const again = () => run(join(all.mission, 'mission.md'), { branch: 'late', repo: all.shop })
    expect(again().out).toStartWith('kept: the worktree')
    return { ...all, again, index: git(all.tree, 'rev-parse', '--path-format=absolute', '--git-path', 'index') }
  }

  test('is refused while an index.lock lies in it', () => {
    const { again, index } = made()
    writeFileSync(`${index}.lock`, '')
    expect(again().out).toMatch(/^refused: .*index\.lock.*the `git` skill repair it.* Nothing was changed\.$/)
  })

  test('is refused when git would delete most of its files with the next commit', () => {
    const { again, index } = made()
    rmSync(index)
    expect(again().out).toMatch(/^refused: .*staged as deleted.*the `git` skill repair it/)
  })

  test('is not refused when git would delete a few of its files', () => {
    const { again, tree } = made()
    git(tree, 'rm', '-q', ...FILES.slice(0, 5))
    expect(again().code).toBe(0)
  })

  test('is refused when git does not work in it, such as after the repo moved', () => {
    const { at, mission, shop } = made()
    const moved = join(at, 'moved shop')
    renameSync(shop, moved)
    const { out } = run(join(mission, 'mission.md'), { branch: 'late', repo: moved })
    expect(out).toMatch(/^refused: git does not work in .*the `git` skill repair it/)
    git(moved, 'worktree', 'repair', join(mission, 'worktrees', 'my shop'))
    expect(run(join(mission, 'mission.md'), { branch: 'late', repo: moved }).code).toBe(0)
  })

  test('is named when a session starts on the Mission, and so is a repo that is gone', () => {
    const { at, mission, shop, tree } = made()
    renameSync(shop, join(at, 'moved shop'))
    const { code, out } = run(join(mission, 'mission.md'), {}, '', TODAY, 's1')
    expect(code).toBe(0)
    expect(out).toContain(`note: the repo ${plain(shop)} is gone, so it was moved or deleted`)
    expect(out).toContain(`note: git does not work in ${plain(tree)}`)
    rmSync(tree, { recursive: true, maxRetries: 5 })
    expect(run(join(mission, 'mission.md'), {}, '', TODAY, 's2').out).toContain(`note: the worktree ${plain(tree)} is gone`)
    writeFileSync(join(mission, 'mission.md'), read(mission, 'mission.md').replace(/(, worktree .*)/, '$1. Removed on 2026-03-04'))
    expect(run(join(mission, 'mission.md'), {}, '', TODAY, 's3').out).not.toContain(plain(tree))
  })
})

test('a home of Missions inside a repo is kept out of git', () => {
  const { shop } = setup()
  const home = join(shop, '.lucid', 'missions')
  expect(run(join(home, 'x', 'mission.md'), { ...OPEN, repo: shop, branch: 'gone' }).code).toBe(1)
  expect(git(shop, 'status', '--porcelain')).toBe('')
  expect(run(join(home, 'x', 'mission.md'), { ...OPEN, repo: shop, 'new-branch': 'x', from: 'main' }).code).toBe(0)
  expect(read(home, '.gitignore')).toBe('*\n')
  expect(git(shop, 'status', '--porcelain')).toBe('')
})

describe('the layout', () => {
  const WORK = { 'new-branch': 'late', from: 'main' }

  test('of a new Mission gives each name its folder, and makes no other folder', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    expect(readdirSync(mission)).toEqual(['mission.md'])
    const places = { research: ['research-a-map.md', 'expedition-a.md', 'code-a.md', 'diagnosis-a.md', 'concepts-a.md', 'questionnaire-a.md'], planning: ['plan.md', 'map.md', 'dream-a.md', 'critique-a.md', 'premortem-a.md', 'problem-a.md', 'options-a.md'], building: ['review-a.md', 'architecture-a.md'] }
    for (const [folder, names] of Object.entries(places)) for (const name of names) {
      expect(run(join(mission, name), RESULT, 'x').out).toContain(`saved: ${plain(mission)}/${folder}/${name}`)
      // The same with its folder in the path.
      expect(run(join(mission, folder, name), RESULT, 'x').out).toStartWith(`kept: ${plain(mission)}/${folder}/${name}`)
    }
    expect(readdirSync(mission).sort()).toEqual(['building', 'mission.md', 'planning', 'research'])
  })

  test('gives each name in the table of the reference the folder that stands there', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const table = readFileSync(join(import.meta.dir, '..', 'references', 'workflow-files.md'), 'utf8')
    // Without those in a folder of their own, such as tickets/, which the script does not write.
    const names = [...table.matchAll(/^\|[^|]*\| `(research|planning|building)\/` \| (.*) \|$/gm)].flatMap(([, folder, files]) =>
      [...files!.matchAll(/`([^`/]+\.md)`/g)].map(([, name]) => ({ folder: folder!, name: name!.replace(/<[a-z]+>/g, 'a') })))
    expect(names.map(one => one.name)).toEqual(expect.arrayContaining(['research-a-map.md', 'plan.md', 'critique-a.md', 'premortem-a.md', 'problem-a.md', 'options-a.md', 'review-a.md', 'explanation-a.md', 'history-a.md', 'names-a.md', 'check-a.md']))
    for (const { folder, name } of names) expect(run(join(mission, name), RESULT, 'x').out).toContain(`saved: ${plain(mission)}/${folder}/${name}`)
  })

  test('of a flat Mission stays as it is, also for a worktree', () => {
    const { shop, mission } = setup()
    flat(mission)
    expect(run(join(mission, 'research-a.md'), { ...RESULT, ...WORK, repo: shop }, 'x').code).toBe(0)
    expect(readdirSync(mission).sort()).toEqual(['mission.md', 'my shop', 'research-a.md'])
    expect(read(mission, 'mission.md')).not.toContain('layout')
    expect(run(join(mission, 'research', 'research-b.md'), RESULT, 'x').out).toContain('has the flat layout')
    expect(readdirSync(mission)).not.toContain('research')
    for (const name of ['critique-a.md', 'premortem-a.md', 'problem-a.md', 'options-a.md']) expect(run(join(mission, name), RESULT, 'x').out).toContain(`saved: ${plain(mission)}/${name}`)
    expect(readdirSync(mission)).not.toContain('planning')
  })

  test('refuses a wrong place and a name without one, and changes nothing', () => {
    const { at, mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const before = everything(at)
    const why = (...path: string[]) => { const { code, out } = run(join(mission, ...path), RESULT, 'x'); expect(code).toBe(1); return out }
    expect(why('planning', 'research-a.md')).toContain('belongs in research/ and not in planning/')
    for (const name of ['notes.md', 'critique.md', 'options.md']) expect(why(name)).toContain('is no name for a result')
    expect(why('building', 'tickets', '01-a.md')).toContain('saves no file in building/tickets/')
    expect(why('worktrees', 'shop', 'plan.md')).toContain('lies inside the Mission')
    expect(why('notes', 'plan.md')).toContain('lies inside the Mission')
    expect(run(join(mission, 'research', 'mission.md'), OPEN).out).toContain('mission.md lies directly in the Mission')
    expect(everything(at)).toEqual(before)
  })

  test('opens no Mission with the name of a folder, but goes on in an old one', () => {
    const { home } = setup()
    expect(run(join(home, 'research', 'research-a.md'), { ...OPEN, ...RESULT }, 'x').out).toContain('no name for one')
    expect(run(join(home, 'research', 'mission.md'), OPEN).out).toContain('no name for one')
    expect(existsSync(join(home, 'research'))).toBe(false)
    flat(join(home, 'research'))
    expect(run(join(home, 'research', 'research-a.md'), RESULT, 'x').out).toContain(`saved: ${plain(home)}/research/research-a.md`)
  })

  test('of a folder that held only worktrees follows where they lie', () => {
    const { shop, home, mission, tree } = setup()
    git(shop, 'worktree', 'add', '-q', '-b', 'late', tree)
    expect(run(join(mission, 'plan.md'), { ...OPEN, ...RESULT, branch: 'late', repo: shop }, 'x').out).toContain(`kept: the worktree ${plain(tree)}`)
    expect(read(mission, 'mission.md')).toContain('\nlayout: 2\nphase: Plan\n---\n')
    const old = join(home, 'old')
    git(shop, 'worktree', 'add', '-q', '-b', 'old', join(old, 'my shop'))
    expect(run(join(old, 'plan.md'), { ...OPEN, ...RESULT, branch: 'old', repo: shop }, 'x').out).toContain(`saved: ${plain(old)}/plan.md`)
    expect(read(old, 'mission.md')).not.toContain('layout')
  })

  test('takes two repos of the same name', () => {
    const { at, shop, mission } = setup()
    const other = join(at, 'other', 'my shop')
    git(at, 'clone', '-q', shop, other)
    run(join(mission, 'mission.md'), { ...OPEN, ...WORK, repo: shop })
    expect(run(join(mission, 'mission.md'), { ...WORK, repo: other }).out).toContain('/worktrees/my shop-late, on the new branch')
    expect(read(mission, 'mission.md')).toContain(`- ${plain(other)}, branch \`late\`, worktree ${plain(join(mission, 'worktrees', 'my shop-late'))}\n`)
  })

  test('follows no link out of the Mission', () => {
    const { at, shop, mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    const outside = join(at, 'outside')
    mkdirSync(outside)
    for (const folder of ['research', 'worktrees']) symlinkSync(outside, join(mission, folder), 'junction')
    expect(run(join(mission, 'research-a.md'), RESULT, 'x').out).toContain('is a link or no folder')
    expect(run(join(mission, 'mission.md'), { ...WORK, repo: shop }).out).toContain('is a link or no folder')
    expect(readdirSync(outside)).toEqual([])
  })

  test('that is unknown or was lost is refused', () => {
    const { mission } = setup()
    run(join(mission, 'plan.md'), { ...OPEN, ...RESULT }, 'x')
    const index = join(mission, 'mission.md'), text = read(index)
    writeFileSync(index, text.replace('layout: 2', 'layout: 3'))
    expect(run(join(mission, 'map.md'), RESULT, 'x').out).toContain('Update Lucid')
    writeFileSync(index, text.replace('layout: 2\n', ''))
    expect(run(join(mission, 'map.md'), RESULT, 'x').out).toContain('has no line `layout: 2`')
  })

  test('is not that of a mission.md that a project has for itself', () => {
    const { shop } = setup()
    writeFileSync(join(shop, 'mission.md'), '# Our mission\n')
    expect(run(join(shop, '.lucid', 'missions', 'x', 'plan.md'), { ...OPEN, ...RESULT }, 'x').code).toBe(0)
  })
})

describe('a result that is there already', () => {
  const STAGE = { status: 'open', next: 'run stage 1: what is loud?', log: 'Opened the expedition' }
  const PICK = { status: 'open', next: 'pick the question of stage 2', 'waits-for': 'you', log: 'Stage 1 is over' }

  test('gets its new opening lines together with mission.md, and keeps its text', () => {
    const { mission } = setup(), at = join(mission, 'research', 'expedition-a.md')
    run(join(mission, 'expedition-a.md'), { ...OPEN, ...STAGE }, 'Goal: quiet', '2026-03-01')
    writeFileSync(at, `${read(at)}\nStage: 1, what is loud?\n`)
    const { code, out } = run(join(mission, 'expedition-a.md'), PICK)
    expect(code).toBe(0)
    expect(out).toContain(`updated: ${plain(at)}, open`)
    expect(read(at)).toBe('---\nstatus: open\nupdated: 2026-03-04\nnext: pick the question of stage 2\nwaits-for: you\n---\n\nGoal: quiet\n\nStage: 1, what is loud?\n')
    expect(read(mission, 'mission.md')).toContain('\nupdated: 2026-03-04\nnext: pick the question of stage 2\nwaits-for: you\nlayout: 2\n')
    expect(read(mission, 'mission.md')).toContain('- 2026-03-04: Stage 1 is over (expedition-a.md)')
    const before = everything(mission)
    expect(run(join(mission, 'expedition-a.md'), PICK, '', '2026-03-05').out).not.toMatch(/^(?!kept: )/m)
    expect(everything(mission)).toEqual(before)
    run(join(mission, 'expedition-a.md'), { status: 'done', next: 'none', log: 'Finished it' })
    expect(read(at)).toStartWith('---\nstatus: done\nupdated: 2026-03-04\nnext: none\n---\n\nGoal: quiet')
    expect(read(mission, 'mission.md')).toContain('\nstatus: open\nupdated: 2026-03-04\nnext: none\nlayout: 2\n')
  })

  test('is found in an old flat Mission, and keeps the line ends of Windows and its other lines', () => {
    const { mission } = setup(), at = join(mission, 'expedition-a.md')
    flat(mission)
    writeFileSync(at, '---\r\nstatus: open\r\nupdated: 2026-01-02\r\nnext: go on\r\nmodel: x\r\n---\r\n\r\nGoal: quiet\r\n')
    expect(run(at, PICK).code).toBe(0)
    expect(read(at)).toBe('---\r\nstatus: open\r\nupdated: 2026-03-04\r\nnext: pick the question of stage 2\r\nwaits-for: you\r\nmodel: x\r\n---\r\n\r\nGoal: quiet\r\n')
    expect(read(mission, 'mission.md')).toContain('\nnext: pick the question of stage 2\nwaits-for: you\n---\n')
  })

  test('is refused when it is not there, or has no opening lines, and nothing changes', () => {
    const { mission } = setup()
    run(join(mission, 'mission.md'), OPEN)
    mkdirSync(join(mission, 'research'))
    writeFileSync(join(mission, 'research', 'expedition-b.md'), 'Goal: quiet\n')
    const before = everything(mission)
    expect(run(join(mission, 'expedition-a.md'), PICK).out).toMatch(/^refused: there is no .*expedition-a\.md yet, and no result after the empty line/)
    expect(run(join(mission, 'expedition-b.md'), PICK).out).toMatch(/^refused: .*expedition-b\.md lacks the line `status:`/)
    expect(everything(mission)).toEqual(before)
  })
})

describe('a stage that is over', () => {
  const NEXT = 'run stage 1: what is loud?'
  /** A Mission whose log was written on by hand, while mission.md kept its next step. */
  const withLog = (log: string, next = NEXT) => {
    const { mission } = setup()
    run(join(mission, 'expedition-a.md'), { ...OPEN, status: 'open', next, log: 'Opened the expedition' }, `Goal: quiet\n\n${log}`, '2026-03-01')
    return mission
  }
  const OVER = 'Stage: 1, what is loud?\nCandidate: how to slow the fan?\nRecommended: how to slow the fan?, because it is loudest'
  const next = (mission: string) => /^next: (.*(?:\nwaits-for: you)?)$/m.exec(read(mission, 'mission.md'))?.[1]

  test('is no next step any more once a session starts, although nobody said so in mission.md', () => {
    const mission = withLog(OVER)
    expect(run(join(mission, 'mission.md'), {}, '', TODAY, 's1').out).toContain('the next step, because stage 1 is over')
    expect(next(mission)).toBe('pick the question of stage 2\nwaits-for: you')
    // Only the session worked on it today, as with every session that is listed.
    expect(read(mission, 'mission.md')).toContain('\nupdated: 2026-03-01\n')
    expect(run(join(mission, 'mission.md'), {}, '', TODAY, 's1').out).toMatch(/^kept: /)
  })

  test('gives way to the question that was picked, also in an old log with legs', () => {
    const mission = withLog(`${OVER.replace('Stage:', 'Leg:')}\nPicked: how to slow the fan?`, 'run leg 1')
    run(join(mission, 'mission.md'), {})
    expect(next(mission)).toBe('run stage 2: how to slow the fan?')
  })

  test('changes no next step that is not about a stage, that is ahead, or that the request gives', () => {
    for (const other of ['ask for a budget', 'pick the question of stage 2', 'run stage 2: how to slow the fan?']) {
      const mission = withLog(OVER, other)
      run(join(mission, 'mission.md'), {})
      expect(next(mission)).toBe(other)
    }
    const mission = withLog(OVER)
    run(join(mission, 'mission.md'), { next: 'repeat stage 1 with a better meter' })
    expect(next(mission)).toBe('repeat stage 1 with a better meter')
  })

  test('is not one that stopped halfway, or whose log is done', () => {
    const halfway = withLog('Stage: 1, what is loud?\nEvidence: the fan, a.md')
    run(join(halfway, 'mission.md'), {})
    expect(next(halfway)).toBe(NEXT)
    const done = withLog(OVER), log = join(done, 'research', 'expedition-a.md')
    writeFileSync(log, read(log).replace('status: open', 'status: done'))
    run(join(done, 'mission.md'), {})
    expect(next(done)).toBe(NEXT)
  })
})

describe('the status line', () => {
  const at = (mission: string, phase: string) => run(join(mission, 'mission.md'), { phase }).out.split('\n').at(-1)
  const put = (mission: string, name: string, body: string, head = 'status: open') => {
    mkdirSync(join(mission, name, '..'), { recursive: true })
    writeFileSync(join(mission, name), `---\n${head}\nupdated: ${TODAY}\nnext: go on\n---\n${body}\n`)
  }
  const opened = (more: Names = {}) => {
    const { mission } = setup()
    expect(run(join(mission, 'mission.md'), { ...OPEN, 'new-goal': 'yes', ...more }).code).toBe(0)
    return mission
  }
  const agree = (mission: string, ...checks: string[]) => {
    const index = join(mission, 'mission.md')
    writeFileSync(index, read(index).replace('## Repos', () => `## Finish line\n\n${checks.join('\n')}\n- Out: logins\n\n## Repos`))
  }
  const FOUR = ['- [ ] A person marks an order', '- [ ] The list prints', '- [ ] Two unlike shops can use it', '- [ ] Never: a paid order is marked']

  test('of an exploration counts rounds, the questions that no line closes, and the checks', () => {
    const mission = opened()
    agree(mission, ...FOUR)
    const log = ['Goal: x', 'Round: 1', 'Question: Who marks, and when?', 'Question: Where is it kept?', 'Question: Which printer?', 'Question: Who pays?']
    put(mission, 'research/exploration-orders.md', log.join('\n'))
    expect(at(mission, 'Explore')).toBe('status line: Explore · round 1 of at most 3 · 4 questions open · finish line: 0 of 4 checks pass · waiting for you: nothing')
    put(mission, 'research/exploration-orders.md', [...log, 'Answered: Who marks, and when?, the clerk', 'Round: 2', 'Decision: Where is it kept?, here or there', 'Assumed: Which printer?, any'].join('\n'))
    expect(at(mission, 'Explore')).toContain('round 2 of at most 3 · 1 question open')
  })

  test('of a build counts the Tickets, also those that came on top, and never one that was given up', () => {
    const mission = opened()
    agree(mission, FOUR[0]!.replace('[ ]', '[x]'), ...FOUR.slice(1))
    for (const n of [1, 2, 3, 4, 5, 6, 7]) put(mission, `building/tickets/0${n}-a.md`, '', n < 6 ? 'status: done' : 'status: open')
    expect(at(mission, 'Build')).toContain('Build · 5 of 7 tickets · ')
    for (const n of [8, 9]) put(mission, `building/tickets/0${n}-a.md`, '', n === 8 ? 'status: open\nwaits-for: you' : 'status: open')
    put(mission, 'building/tickets/10-a.md', '', 'status: dropped')
    expect(at(mission, 'Build')).toBe('status line: Build · 5 of 9 tickets (was 7) · finish line: 1 of 4 checks pass · waiting for you: 1 answer')
    expect(read(mission, 'mission.md').match(/^tickets: /gm)).toHaveLength(1)
  })

  test('of a plan counts what is decided and each question that waits, but not what is superseded', () => {
    const mission = opened()
    put(mission, 'planning/plan.md', '- 2026-03-04: Decided: a. Why: b.\n- 2026-03-04: Open: c?\n- 2026-03-04: Open: d?\n- 2026-03-03: Open: e?\n  Superseded on 2026-03-04: yes', 'status: open\nwaits-for: you')
    expect(at(mission, 'Plan')).toBe('status line: Plan · 1 decision made, 2 open · finish line: not agreed yet · waiting for you: 2 answers')
  })

  test('of a plan shows the questions that came after a finished decision map', () => {
    const mission = opened()
    put(mission, 'planning/decisions/01-a.md', '', 'status: done')
    put(mission, 'planning/plan.md', '- 2026-03-04: Open: c?\n- 2026-03-04: Open: d?', 'status: open\nwaits-for: you')
    expect(at(mission, 'Plan')).toBe('status line: Plan · 1 decision made, 2 open · finish line: not agreed yet · waiting for you: 2 answers')
  })

  test('of a plan counts a decision once, also when the ticket of a map and plan.md both hold it', () => {
    const mission = opened()
    put(mission, 'planning/decisions/01-store.md', '# 01: Which store?\n\n## Result\n\nUse one SQLite file. It needs no server.', 'status: done')
    put(mission, 'planning/decisions/02-day.md', '# 02: Which day?\n\n## Result\n\nFriday', 'status: done')
    const entries = ['- 2026-03-04: Decided: Use one SQLite file. Why: no server.', '- 2026-03-04: Decided: Lists go out on Friday. Why: it is quiet (planning/decisions/02-day.md)']
    const made = (...more: string[]) => { put(mission, 'planning/plan.md', [...entries, ...more].join('\n')); return at(mission, 'Plan') }
    expect(made()).toContain('Plan · 2 decisions made, 0 open')
    // Another decision is never taken for one of a ticket.
    expect(made('- 2026-03-04: Decided: One SQLite file. Why: a.', '- 2026-03-04: Decided: Yes. Why: a.', '- 2026-03-04: Decided: Yes. Why: b.', '- 2026-03-04: Decided: Sunday is off. Why: rest (planning/decisions/02-day.md)')).toContain('Plan · 6 decisions made')
    put(mission, 'planning/decisions/01-store.md', '# 01: Which store?\n\n## Result\n\nWe will not use one SQLite file.', 'status: done')
    expect(made()).toContain('Plan · 3 decisions made')
    put(mission, 'planning/decisions/01-store.md', '# 01: Which store?\n\n## Result\n\nUse one SQLite file. It needs no server.', 'status: done')
    expect(made('- 2026-03-04: Decided: The clerk pays. Why: habit.', '- 2026-03-04: Open: which printer?', '', '## Summary', '', '- Decided: The clerk pays')).toContain('Plan · 3 decisions made, 1 open')
  })

  test('of an open expedition counts its stages and the questions that are left', () => {
    const mission = opened()
    put(mission, 'research/expedition-a.md', 'Stage: 1, why?\nCandidate: q1\nCandidate: q2\nRecommended: q1, because it is cheap\nPicked: q1\nLeg: 2, q1?\nCandidate: q3\nRecommended: q3, because it is cheap')
    expect(at(mission, 'Explore')).toContain('Explore · stage 2 · 2 questions open · finish line: not agreed yet · waiting for you: 1 answer')
  })

  test('is kept as the phase of the Mission once, and the name of a file says it without the line', () => {
    const mission = opened(), index = join(mission, 'mission.md'), phases = () => read(index).match(/^phase: .*$/gm)
    expect(phases()).toBe(null)
    for (const [file, phase] of [['dream-a.md', 'Dream'], ['exploration-a.md', 'Explore'], ['plan.md', 'Plan'], ['research-a.md', 'Plan']] as const) {
      expect(run(join(mission, file), { status: 'open', next: 'go on', log: `Saved ${file}` }, 'x').out).not.toContain('status line')
      expect(phases()).toEqual([`phase: ${phase}`])
    }
    at(mission, 'Build')
    run(join(mission, 'plan.md'), { status: 'done', next: 'go on', log: 'Ended the plan' })
    expect(phases()).toEqual(['phase: Build'])
    at(mission, 'Explore')
    expect(phases()).toEqual(['phase: Explore'])
  })

  test('comes with the save of a result, and after a refusal it does not', () => {
    const mission = opened()
    const result = { status: 'open', next: 'agree to the checks', 'waits-for': 'you', log: 'Wrote the checks', phase: 'Dream' }
    expect(run(join(mission, 'dream-orders.md'), result, 'One').out).toEndWith('status line: Dream · finish line: not agreed yet · waiting for you: 1 answer')
    expect(run(join(mission, 'dream-orders.md'), result, 'Other').out).not.toContain('status line')
  })

  test('needs no Mission and opens none, and leaves one that has ended as it is', () => {
    const { home, mission } = setup()
    expect(at(mission, 'Dream')).toBe('status line: Dream · finish line: not agreed yet · waiting for you: 1 answer')
    expect(at(mission, 'Build')).toBe('status line: Build · no tickets · finish line: not agreed yet · waiting for you: nothing')
    expect(existsSync(home)).toBe(false)
    const over = opened({ 'waits-for': 'you' }), index = join(over, 'mission.md')
    writeFileSync(index, read(index).replace('status: open', 'status: done'))
    const before = everything(over)
    expect(at(over, 'Build')).toContain('waiting for you: nothing')
    expect(everything(over)).toEqual(before)
  })

  test('is not given for a Mission without a mission.md, whose files it would count as none', () => {
    const { mission } = setup(), only = { phase: 'Plan' }, index = join(mission, 'mission.md')
    put(mission, 'decisions/01-currency.md', '# 01: Which currency?', 'status: open\nwaits-for: you')
    const before = everything(mission), { code, out } = run(index, only)
    expect(code).toBe(1)
    expect(out).toBe(`refused: there is no status line, because ${plain(mission)} has no mission.md, and without it nothing there is counted. To open the Mission, give \`goal:\` and \`next:\` too. Nothing was changed.`)
    expect(everything(mission)).toEqual(before)
    // What the answer asks for settles it, and the files that were there count.
    const opening = run(index, { ...OPEN, 'new-goal': 'yes', ...only })
    expect(opening.code).toBe(0)
    expect(opening.out).toEndWith('status line: Plan · 0 decisions made, 1 open · finish line: not agreed yet · waiting for you: 1 answer')
  })

  test('takes the four phases and no other word', () => {
    expect(() => parse('/m/a/mission.md', text({ phase: 'Test' }))).toThrow('`phase:` is one of Dream, Explore, Plan, Build')
  })

  test('reads a flat Mission too', () => {
    const { mission } = setup()
    flat(mission)
    put(mission, 'tickets/01-a.md', '', 'status: done')
    expect(at(mission, 'Build')).toContain('1 of 1 ticket · ')
  })
})

describe('a source that a kill cut off', () => {
  test('is named when a session starts on the Mission, in both layouts, and a whole one is not', () => {
    const { mission } = setup(), old = setup().mission
    run(join(mission, 'mission.md'), OPEN)
    flat(old)
    for (const [at, sources] of [[mission, 'research/sources'], [old, 'sources']] as const) {
      const reports = sources.replace('sources', 'reports')
      for (const folder of [sources, reports]) mkdirSync(join(at, folder), { recursive: true })
      writeFileSync(join(at, sources, 'empty.md'), '')
      writeFileSync(join(at, sources, 'cut.md'), '<h1>Fan')
      writeFileSync(join(at, sources, 'whole.md'), '---\nstatus: done\n---\n\n- Link: https://example.com\n\nThe text')
      writeFileSync(join(at, sources, 'reported.md'), 'The text')
      writeFileSync(join(at, reports, 'reported.md'), 'The report')
      const { code, out } = run(join(at, 'mission.md'), {}, '', TODAY, 's1')
      expect(code).toBe(0)
      expect(out).toContain(`note: not saved in full, so read again: ${sources}/cut.md, ${sources}/empty.md`)
      expect(out).not.toMatch(/whole|reported/)
    }
  })
})

describe('the request', () => {
  const wrong = (names: Names, body = '', file = join(root, 'home', 'x', 'plan.md')) => { try { parse(file, text(names, body)); return '' } catch (error) { return (error as Error).message } }
  test('is refused when a part is missing, unknown or in the wrong place', () => {
    expect(wrong(RESULT, 'x')).toBe('')
    expect(wrong({ ...RESULT, force: 'yes' }, 'x')).toContain('is none of')
    expect(wrong({ ...RESULT, status: 'dropped' }, 'x')).toBe('')
    expect(wrong({ ...RESULT, status: 'paused' }, 'x')).toContain('open, done or dropped')
    expect(wrong({ ...RESULT, 'waits-for': 'you' }, 'x')).toBe('')
    expect(wrong({ ...RESULT, 'waits-for': 'Kari' }, 'x')).toContain('`waits-for:` is you')
    const index = join(root, 'home', 'x', 'mission.md')
    expect(wrong({ 'waits-for': 'you' }, '', index)).toContain('`waits-for:` needs `next:`')
    expect(wrong({ 'open-again': 'more to do' }, '', index)).toContain('`open-again:` needs `next:`')
    expect(wrong({ 'change-goal': 'more to do', next: 'go on' }, '', index)).toContain('`change-goal:` needs `goal:` and `next:`')
    expect(wrong({ 'change-goal': 'more to do', goal: 'Another' }, '', index)).toContain('`change-goal:` needs `goal:` and `next:`')
    expect(wrong({ 'change-goal': 'more to do', goal: 'Another', next: 'go on', 'new-goal': 'yes' }, '', index)).toContain('not both')
    expect(wrong(RESULT, '---\nstatus: done\n---')).toContain('opening lines of its own')
    expect(wrong(RESULT, 'x', 'plan.md')).toContain('not a full path')
    expect(wrong(RESULT, 'x', `${root}/home/x/../y/plan.md`)).toContain('holds `..`')
    if (process.platform !== 'win32') expect(wrong(RESULT, 'x', `${root}/home/x\\planning/plan.md`)).toContain('backslash')
    expect(wrong(RESULT, 'x', join(root, 'home', 'x', 'plan.sh'))).toContain('no name')
    expect(wrong({ ...RESULT, repo: root, 'new-branch': 'x' }, 'x')).toContain('go together')
    expect(wrong({ ...RESULT, repo: root, 'new-branch': 'x', from: 'y', branch: 'z' }, 'x')).toContain('not both')
    expect(wrong({ status: 'done' }, '', join(root, 'home', 'x', 'mission.md'))).toContain('changes no status')
  })
  test('can hold lines like its own in the result', () => {
    expect(parse(join(root, 'home', 'x', 'plan.md'), text(RESULT, 'goal: not a line of the request')).body).toBe('goal: not a line of the request')
  })
})

/** The script as a skill starts it: from `/`, with the request on its standard input. */
const start = (file: string, input: string) => new Promise<{ code: number | null, out: string }>(done => {
  const child = spawn(process.execPath, ['--cwd=/', SCRIPT, file], { env, cwd: root })
  let out = ''
  child.stdout.on('data', data => { out += data })
  child.stderr.on('data', data => { out += data })
  child.on('close', code => done({ code, out: plain(out) }))
  child.stdin.end(input)
})

describe('as a program', () => {
  test('two at once with the same request do it once, and with two results keep both', async () => {
    const { shop, mission } = setup()
    const same = text({ ...OPEN, repo: shop, 'new-branch': 'late', from: 'main' })
    const twins = await Promise.all([1, 2, 3, 4].map(() => start(join(mission, 'mission.md'), same)))
    expect(twins.map(one => one.code)).toEqual([0, 0, 0, 0])
    expect(twins.filter(one => one.out.includes('made: '))).toHaveLength(1)
    expect(git(shop, 'worktree', 'list').split('\n')).toHaveLength(2)
    const many = await Promise.all([1, 2, 3, 4, 5].map(n => start(join(mission, `research-${n}.md`), text({ ...RESULT, log: `Read source ${n}`, repo: shop }, `Fact ${n}`))))
    expect(many.map(one => one.code)).toEqual([0, 0, 0, 0, 0])
    for (const n of [1, 2, 3, 4, 5]) expect(read(mission, 'mission.md')).toContain(`Read source ${n} (research-${n}.md)`)
    expect(readdirSync(mission).filter(name => name.endsWith('.tmp'))).toEqual([])
  }, 60_000)

  test('a wrong request ends with 2, and a refusal with 1', async () => {
    const { mission } = setup()
    expect(await start(join(mission, 'mission.md'), 'hello\n')).toMatchObject({ code: 2, out: expect.stringContaining('Nothing was changed.') })
    expect(await start(join(mission, 'plan.md'), text(RESULT, 'x'))).toMatchObject({ code: 1, out: expect.stringContaining('refused: ') })
    expect(existsSync(mission)).toBe(false)
  }, 30_000)

  test('a killed run leaves no lock behind', async () => {
    const { home, mission } = setup()
    mkdirSync(home, { recursive: true })
    const holder = spawn(process.execPath, ['--cwd=/', '-e', `const { Database } = require('bun:sqlite'); const db = new Database(${JSON.stringify(join(home, '.lock'))}); db.run('BEGIN EXCLUSIVE'); console.log('held'); setInterval(() => db, 1000)`])
    await new Promise(done => holder.stdout.once('data', done))
    expect(save(parse(join(mission, 'mission.md'), text(OPEN)), { wait: 100 }).lines.join()).toContain('another run is still at work')
    const ended = new Promise(done => holder.once('close', done))
    holder.kill('SIGKILL')
    await ended
    expect(save(parse(join(mission, 'mission.md'), text(OPEN)), { wait: 5000 }).code).toBe(0)
  }, 30_000)
})
