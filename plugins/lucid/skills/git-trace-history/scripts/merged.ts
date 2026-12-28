// generated-from: shared/scripts/merged.ts by `harness vendor`. Edit the source, then run `harness vendor`.
// Says of each branch whether its work is merged, squash and rebase merges included. It changes nothing and fetches nothing.
//
//   bun --cwd=/ merged.ts [--into=<branch>] <folder of the repo> <branch>...
//
// One line for each branch: `<verdict>: <branch>: <why>`.
//
//   merged       the main branch holds the last commit of the branch, or a merged pull request into the main branch does
//   no work      the branch got no commit of its own
//   not merged   its last commit is in neither, also when only the commits made after the merge are missing
//   gone         the repo has no such branch
//   not checked  nobody could say, such as without `gh` or a connection
//
// A squash or a rebase writes new commits, so Git alone calls such a branch unmerged for ever. The proof is then the
// pull request: GitHub keeps the commits that it merged, and each commit holds all the ones before it. When the last
// commit of the branch is one of them, no work of the branch is missing. Equal files prove nothing, and are not looked at.
//
// Needs Bun 1.3.8 or newer. No packages.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

export type Verdict = 'merged' | 'no work' | 'not merged' | 'gone' | 'not checked'
export type Answer = { ok: boolean, out: string, err: string }
type Gh = (args: string[]) => Answer
type Pull = { number: number, state: string, url: string, baseRefName: string, headRefOid: string }

/** Without the variables that would point git or gh at another repo than the one in the folder. */
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_') && name !== 'GH_REPO'))
const run = (program: string, cwd: string, args: string[], timeout?: number): Answer => {
  const { status, stdout, stderr, error } = spawnSync(program, args, { cwd, encoding: 'utf8', timeout, maxBuffer: 1 << 26, env: { ...env, GH_PROMPT_DISABLED: '1' } })
  const code = (error as NodeJS.ErrnoException | undefined)?.code
  // A working folder that is gone gives the same code as a program that is.
  const err = code === 'ENOENT' ? existsSync(cwd) ? `${program} is not installed` : 'there is no such folder, so the repo was moved or deleted' : code === 'ETIMEDOUT' ? `${program} gave no answer in ${timeout! / 1000} seconds` : error?.message ?? stderr
  return { ok: error === undefined && status === 0, out: stdout ?? '', err }
}
const ghIn = (repo: string): Gh => args => run('gh', repo, args, 30_000)
/** Gives the first failure again and asks no more, so that many branches do not each wait for a host that is away. */
export const untilItFails = (gh: Gh): Gh => {
  let failed: Answer | undefined
  return args => {
    if (failed !== undefined) return failed
    const answer = gh(args)
    if (!answer.ok) failed = answer
    return answer
  }
}

/** The branch that the work goes into: the named one, or the one that the host calls its default, or main or master. */
function target(git: Gh, remote: string | undefined, named?: string): { name: string, tips: string[] } | undefined {
  const head = remote && git(['symbolic-ref', '--quiet', `refs/remotes/${remote}/HEAD`])
  const names = named !== undefined ? [named] : head && head.ok ? [head.out.trim().slice(`refs/remotes/${remote}/`.length)] : ['main', 'master']
  for (const name of names) {
    // The merge can be here and not on the host yet, or the other way round.
    const tips = [`refs/heads/${name}`, ...(remote ? [`refs/remotes/${remote}/${name}`] : [])].filter(ref => git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).ok)
    if (tips.length > 0) return { name, tips }
  }
  return undefined
}

function read<T>({ ok, out, err }: Answer, fits: (value: any) => T | undefined): T {
  if (!ok) throw new Error(err.trim().split('\n')[0] || 'gh failed and gave no reason')
  let value: unknown
  try { value = JSON.parse(out) } catch {}
  const found = fits(value)
  if (found === undefined) throw new Error('gh gave an answer that this script cannot read')
  return found
}

export function check(repo: string, branch: string, { into: named, gh = ghIn(repo) }: { into?: string, gh?: Gh } = {}): { verdict: Verdict, why: string } {
  // A setting of the user can make git add a signature check to the output of `reflog`.
  const git: Gh = args => run('git', repo, ['-c', 'log.showSignature=false', ...args])
  const isIn = (commit: string, tip: string) => git(['merge-base', '--is-ancestor', commit, tip]).ok
  const remotes = git(['remote']).out.split('\n').filter(Boolean)
  const remote = remotes.includes('origin') ? 'origin' : remotes[0]
  const into = target(git, remote, named)
  if (into === undefined) return { verdict: 'not checked', why: `the repo has no branch ${named === undefined ? 'main or master, and its host names no main branch' : `\`${named}\``}` }

  const tip = git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}^{commit}`])
  const last = tip.ok ? tip.out.trim() : undefined
  if (last !== undefined) {
    if (branch === into.name) return { verdict: 'no work', why: 'it is the branch that work is merged into' }
    const holds = into.tips.find(ref => isIn(last, ref))
    if (holds !== undefined) {
      const steps = git(['reflog', 'show', '--format=%gs', `refs/heads/${branch}`, '--']).out.split('\n').filter(Boolean)
      const isUntouched = steps.length > 0 && steps.every(step => /^branch: |^reset: |: Fast-forward$/.test(step))
        && git(['rev-list', '--first-parent', holds]).out.split('\n').includes(last)
      return isUntouched
        ? { verdict: 'no work', why: `no commit was made on it, and \`${into.name}\` holds all it has` }
        : { verdict: 'merged', why: `\`${into.name}\` holds its last commit, ${last.slice(0, 7)}` }
    }
  }

  const missing = last === undefined ? 'the repo has no branch of this name' : `\`${into.name}\` does not hold its last commit, ${last.slice(0, 7)}`
  const verdict = last === undefined ? 'gone' : 'not merged'
  if (remote === undefined) return { verdict, why: `${missing}, and the repo has no remote with a pull request` }
  try {
    const pulls = read(gh(['pr', 'list', `--head=${branch}`, '--state=all', '--limit=100', '--json=number,state,url,baseRefName,headRefOid']), value => Array.isArray(value) ? value as Pull[] : undefined)
    const merged = pulls.filter(one => one.state === 'MERGED' && one.baseRefName === into.name)
    if (last === undefined) return { verdict, why: `${missing}. ${merged[0] ? `A pull request from a branch of this name is merged into \`${into.name}\`: ${merged[0].url}` : `No merged pull request into \`${into.name}\` has this name`}` }
    const holds = merged.find(one => one.headRefOid === last || isIn(last, one.headRefOid))
      ?? merged.find(one => read(gh(['pr', 'view', String(one.number), '--json=commits']), value => Array.isArray(value?.commits) ? value.commits as { oid: string }[] : undefined).some(({ oid }) => oid === last))
    if (holds !== undefined) return { verdict: 'merged', why: `its last commit, ${last.slice(0, 7)}, is in the pull request that was merged into \`${into.name}\`: ${holds.url}` }
    const seen = pulls.map(one => one.state !== 'MERGED' ? `${one.url} is ${one.state.toLowerCase()}`
      : one.baseRefName === into.name ? `${one.url} is merged, and does not hold it` : `${one.url} went into \`${one.baseRefName}\``)
    return { verdict, why: `${missing}. ${seen.length > 0 ? `Pull requests: ${seen.join(', ')}` : 'It has no pull request'}` }
  } catch (error) {
    return { verdict: last === undefined ? 'gone' : 'not checked', why: `${missing}. Its pull requests could not be checked: ${(error as Error).message}` }
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2), into = args[0]?.startsWith('--into=') ? args.shift()!.slice('--into='.length) : undefined
  const [repo, ...branches] = args
  if (!repo || branches.length === 0 || into === '') {
    console.error('usage: bun --cwd=/ merged.ts [--into=<branch>] <the full path of the repo> <branch>...')
    process.exit(2)
  }
  const found = run('git', repo, ['rev-parse', '--git-dir'])
  if (!found.ok) {
    console.error(`error: git finds no repo in ${repo}: ${found.err.trim()}`)
    process.exit(1)
  }
  const gh = untilItFails(ghIn(repo))
  for (const branch of branches) {
    const { verdict, why } = check(repo, branch, { into, gh })
    // On one line, because the host or a branch name could write lines of its own.
    console.log(`${verdict}: ${branch}: ${why}`.replaceAll(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' '))
  }
}
