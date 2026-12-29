// Whether a branch counts as merged, on real repos in temporary folders. What `gh` says is made up, in the form that
// `gh pr list` and `gh pr view` give.
import { afterAll, expect, setDefaultTimeout, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { type Answer, check, untilItFails } from './merged.ts'

// Each test makes real repos with many git commands. On a slow Windows runner, that once took more than the 5 seconds of Bun.
setDefaultTimeout(30_000)

const home = mkdtempSync(join(tmpdir(), 'merged-'))
afterAll(() => rmSync(home, { recursive: true, force: true }))
writeFileSync(join(home, 'gitconfig'), '[user]\n\tname = Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n')
// Without the git variables of a hook that runs this test, which would point git at another repo.
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))), GIT_CONFIG_GLOBAL: join(home, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' }
const git = (at: string, ...args: string[]) => {
  const { status, stdout, stderr } = spawnSync('git', args, { cwd: at, encoding: 'utf8', env })
  if (status !== 0) throw new Error(`git ${args.join(' ')}: ${stderr}`)
  return stdout.trimEnd()
}
const commit = (at: string, file: string, text = file) => {
  writeFileSync(join(at, file), `${text}\n`)
  git(at, 'add', file)
  git(at, 'commit', '-qm', `Add ${file}`)
  return git(at, 'rev-parse', 'HEAD')
}

let count = 0
/** A clone of a repo on a host, with the branch `sync` that has two commits, in a worktree. */
function repo() {
  const at = join(home, String(++count)), host = join(at, 'host.git'), shop = join(at, 'shop'), tree = join(at, 'mission', 'shop')
  mkdirSync(shop, { recursive: true })
  git(at, 'init', '-q', '--bare', host)
  git(shop, 'init', '-q')
  git(shop, 'remote', 'add', 'origin', host)
  commit(shop, 'start.txt')
  git(shop, 'push', '-q', '-u', 'origin', 'main')
  git(shop, 'worktree', 'add', '-q', '-b', 'sync', tree)
  const first = commit(tree, 'one.txt'), head = commit(tree, 'two.txt')
  return { at, shop, tree, first, head }
}
/** What GitHub does with "Squash and merge", then a fetch: one new commit on main that holds the work of the branch. */
function squash(shop: string) {
  git(shop, 'merge', '-q', '--squash', 'sync')
  git(shop, 'commit', '-qm', 'Sync (#7)')
  git(shop, 'push', '-q', 'origin', 'main')
}

type Pull = { number: number, state: string, baseRefName: string, headRefOid: string, commits?: string[] }
const pull = (headRefOid: string, more: Partial<Pull> = {}): Pull => ({ number: 7, state: 'MERGED', baseRefName: 'main', headRefOid, ...more })
/** `gh` with these pull requests for each branch. It keeps what it was asked. */
function host(...pulls: Pull[]) {
  const asked: string[][] = []
  const gh = (args: string[]): Answer => {
    asked.push(args)
    const url = (one: Pull) => `https://github.com/x/shop/pull/${one.number}`
    if (args[1] === 'view') return { ok: true, out: JSON.stringify({ commits: (pulls.find(one => String(one.number) === args[2])?.commits ?? []).map(oid => ({ oid })) }), err: '' }
    return { ok: true, out: JSON.stringify(pulls.map(one => ({ number: one.number, state: one.state, baseRefName: one.baseRefName, headRefOid: one.headRefOid, url: url(one) }))), err: '' }
  }
  return { gh, asked }
}
const down = (err: string) => (): Answer => ({ ok: false, out: '', err })

test('a branch that main took in with a merge commit is merged, and GitHub is not asked', () => {
  const { shop } = repo(), { gh, asked } = host()
  git(shop, 'merge', '-q', '--no-ff', '-m', 'Merge sync', 'sync')
  expect(check(shop, 'sync', { gh })).toMatchObject({ verdict: 'merged' })
  expect(asked).toEqual([])
})

test('a merge that only the fetched main of the host has counts too', () => {
  const { shop } = repo()
  const start = git(shop, 'rev-parse', 'main')
  git(shop, 'merge', '-q', '--no-ff', '-m', 'Merge sync', 'sync')
  git(shop, 'push', '-q', 'origin', 'main')
  git(shop, 'reset', '-q', '--hard', start)
  expect(check(shop, 'sync', { gh: down('no') }).verdict).toBe('merged')
})

test('a squash merge is proven by the pull request whose head is the head of the branch', () => {
  const { shop, head } = repo()
  squash(shop)
  expect(git(shop, 'branch', '--no-merged', 'main', '--format=%(refname:short)')).toBe('sync')
  const found = check(shop, 'sync', { gh: host(pull(head)).gh })
  expect(found.verdict).toBe('merged')
  expect(found.why).toContain('https://github.com/x/shop/pull/7')
})

test('a rebase merge is proven in the same way, also before the new main is fetched', () => {
  const { shop, head } = repo()
  expect(check(shop, 'sync', { gh: host(pull(head)).gh }).verdict).toBe('merged')
})

test('a commit made after the squash merge is not merged, and the answer names it', () => {
  const { shop, tree, head } = repo()
  squash(shop)
  const late = commit(tree, 'late.txt')
  const found = check(shop, 'sync', { gh: host(pull(head, { commits: [head] })).gh })
  expect(found.verdict).toBe('not merged')
  expect(found.why).toContain(late.slice(0, 7))
  expect(found.why).toContain('pull/7')
})

test('an amended last commit is not merged, although the pull request had the same number of commits', () => {
  const { shop, tree, first, head } = repo()
  squash(shop)
  writeFileSync(join(tree, 'two.txt'), 'better\n')
  git(tree, 'commit', '-qa', '--amend', '-m', 'Add two.txt')
  expect(check(shop, 'sync', { gh: host(pull(head, { commits: [first, head] })).gh }).verdict).toBe('not merged')
})

test('a branch behind the pull request is merged: a commit made on GitHub is not here, and nothing here is missing there', () => {
  const { shop, first, head } = repo()
  const there = 'a'.repeat(40)
  expect(check(shop, 'sync', { gh: host(pull(there, { commits: [first, head, there] })).gh }).verdict).toBe('merged')
  expect(check(shop, 'sync', { gh: host(pull(there, { commits: ['b'.repeat(40), there] })).gh }).verdict).toBe('not merged')
})

test('a pull request that went into another branch, is open or was closed proves nothing', () => {
  const { shop, head } = repo()
  for (const [more, word] of [[{ baseRefName: 'release' }, '`release`'], [{ state: 'OPEN' }, 'open'], [{ state: 'CLOSED' }, 'closed']] as const) {
    const found = check(shop, 'sync', { gh: host(pull(head, more)).gh })
    expect(found.verdict).toBe('not merged')
    expect(found.why).toContain(word)
  }
})

test('two pull requests with one branch name: only the one that holds the head counts', () => {
  const { shop, head } = repo()
  const old = pull('c'.repeat(40), { number: 3, commits: ['c'.repeat(40)] })
  expect(check(shop, 'sync', { gh: host(old).gh }).verdict).toBe('not merged')
  expect(check(shop, 'sync', { gh: host(old, pull(head)).gh }).verdict).toBe('merged')
})

test('when gh fails, or gives no list, the branch is not checked, and the reason is given', () => {
  const { shop } = repo()
  squash(shop)
  const found = check(shop, 'sync', { gh: down('error connecting to api.github.com\ncheck your internet connection') })
  expect(found).toMatchObject({ verdict: 'not checked' })
  expect(found.why).toContain('error connecting to api.github.com')
  expect(check(shop, 'sync', { gh: () => ({ ok: true, out: 'A new version of gh', err: '' }) }).verdict).toBe('not checked')
  expect(check(shop, 'sync', { gh: () => ({ ok: true, out: '{"message":"hello"}', err: '' }) }).verdict).toBe('not checked')
})

test('when only the commits of the pull request cannot be read, the branch is not checked either', () => {
  const { shop } = repo()
  const { gh } = host(pull('a'.repeat(40)))
  expect(check(shop, 'sync', { gh: args => args[1] === 'view' ? down('HTTP 502')() : gh(args) }).verdict).toBe('not checked')
})

test('after one failure gh is not asked again, so without a connection many branches do not each wait', () => {
  const { shop } = repo()
  let calls = 0
  const gh = untilItFails(() => { calls++; return down('gh gave no answer in 30 seconds')() })
  git(shop, 'branch', 'copy', 'sync')
  expect(['sync', 'copy'].map(branch => check(shop, branch, { gh }).verdict)).toEqual(['not checked', 'not checked'])
  expect(calls).toBe(1)
})

test('a repo without a remote has no pull request, so an unmerged branch is not merged and nobody is asked', () => {
  const { shop } = repo(), { gh, asked } = host()
  git(shop, 'remote', 'remove', 'origin')
  expect(check(shop, 'sync', { gh }).verdict).toBe('not merged')
  expect(asked).toEqual([])
})

test('a new branch without a commit has no work: it is not called merged', () => {
  const { shop } = repo(), { gh } = host()
  git(shop, 'branch', 'fresh', 'main')
  commit(shop, 'later.txt')
  expect(check(shop, 'fresh', { gh }).verdict).toBe('no work')
  expect(check(shop, 'main', { gh }).verdict).toBe('no work')
})

test('a branch that main took in by a fast-forward had work, so it is merged', () => {
  const { shop } = repo()
  git(shop, 'merge', '-q', '--ff-only', 'sync')
  expect(check(shop, 'sync', { gh: host().gh }).verdict).toBe('merged')
})

test('a branch that is gone says so, with the merged pull request of its name', () => {
  const { shop, head } = repo()
  const found = check(shop, 'old-sync', { gh: host(pull(head)).gh })
  expect(found.verdict).toBe('gone')
  expect(found.why).toContain('pull/7')
  expect(check(shop, 'old-sync', { gh: down('offline') })).toMatchObject({ verdict: 'gone' })
})

test('with --into, the named branch counts and main does not', () => {
  const { shop, tree } = repo(), { gh } = host()
  git(shop, 'branch', 'set', 'main')
  git(tree, 'checkout', '-q', 'set')
  git(tree, 'merge', '-q', '--no-ff', '-m', 'Merge sync', 'sync')
  expect(check(shop, 'sync', { gh }).verdict).toBe('not merged')
  expect(check(shop, 'sync', { gh, into: 'set' }).verdict).toBe('merged')
  expect(check(shop, 'sync', { gh, into: 'nowhere' }).verdict).toBe('not checked')
})

test('the main branch is the one that the host names', () => {
  const { shop } = repo()
  git(shop, 'branch', '-m', 'main', 'trunk')
  expect(check(shop, 'sync', { gh: host().gh, into: undefined }).why).toContain('main')
  git(shop, 'push', '-q', 'origin', 'trunk')
  git(shop, 'remote', 'set-head', 'origin', 'trunk')
  git(shop, 'merge', '-q', '--no-ff', '-m', 'Merge sync', 'sync')
  expect(check(shop, 'sync', { gh: host().gh }).verdict).toBe('merged')
})

const SCRIPT = join(import.meta.dir, 'merged.ts')
const cli = (path: string, ...args: string[]) => {
  const done = spawnSync(process.execPath, ['--cwd=/', SCRIPT, ...args], { encoding: 'utf8', env: { ...env, PATH: path } })
  return { code: done.status, out: done.stdout, err: done.stderr }
}

test('without a repo and a branch it says how to use it, and in a folder without git it fails', () => {
  expect(cli(process.env.PATH!, home)).toMatchObject({ code: 2, out: '' })
  expect(cli(process.env.PATH!, home, 'sync').code).toBe(1)
})

test('says that a folder is gone, such as after the repo was moved, and not that git is missing', () => {
  const { at, shop } = repo(), moved = join(at, 'moved')
  renameSync(shop, moved)
  const { code, err } = cli(process.env.PATH!, shop, 'sync')
  expect({ code, err }).toEqual({ code: 1, err: `error: git finds no repo in ${shop}: there is no such folder, so the repo was moved or deleted\n` })
  // Where git lies alone: on Windows, gh takes seconds to say that it has no login.
  expect(cli(dirname(Bun.which('git')!), moved, 'sync').code).toBe(0)
})

// A program without `.exe` cannot stand in for gh on Windows.
test.skipIf(process.platform === 'win32')('from the shell: one line for each branch, and without gh it keeps everything', () => {
  const { at, shop, head } = repo()
  squash(shop)
  git(shop, 'branch', 'fresh', 'main')
  const bin = join(at, 'bin'), gh = join(bin, 'gh')
  mkdirSync(bin)
  symlinkSync(Bun.which('git')!, join(bin, 'git'))
  expect(cli(bin, shop, 'sync', 'fresh')).toEqual({ code: 0, err: '', out: expect.stringMatching(/^not checked: sync: .*gh is not installed.*\nno work: fresh: .*\n$/) })

  const pulls = JSON.stringify([{ number: 7, state: 'MERGED', baseRefName: 'main', headRefOid: head, url: 'https://github.com/x/shop/pull/7' }])
  writeFileSync(gh, `#!/bin/sh\n[ "$1 $2 $3" = "pr list --head=sync" ] || exit 9\n[ -z "$GH_REPO" ] || exit 8\necho '${pulls}'\n`)
  chmodSync(gh, 0o755)
  expect(cli(bin, shop, 'sync').out).toMatch(/^merged: sync: .*pull\/7/)
})
