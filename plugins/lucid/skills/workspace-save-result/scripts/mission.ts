// Opens a Mission, makes its worktree and saves a new result in it, in one step. It overwrites and deletes nothing, leaves
// the user's own checkout as it is, and asks nothing. When something is in the way, it refuses before it changes anything.
//
//   bun --cwd=/ mission.ts "<full path of the Mission>/<file>.md" <<'END-OF-RESULT'
//   <name>: <value>
//
//   <the result>
//   END-OF-RESULT
//
// The file is the new Workflow File, or mission.md when there is no result to save. The script puts it in the folder where its
// name belongs, such as research/, and refuses another one. A Mission from before `layout: 2` stays flat. The lines before
// the first empty line:
//
//   goal        the goal in one sentence. Opens the Mission if there is none
//   new-goal    yes, when none of the open Missions of the repo has this goal. The script lists them and asks for this line
//   repo        the full path of the repo, or of the working folder
//   new-branch  the branch to make for a new worktree of the repo, or
//   branch      the branch that exists already, for a new worktree
//   from        where the new branch starts
//   status      of the result: open or done
//   next        where the whole work goes on
//   log         what was found, decided or tried
//
// It also lists the session in mission.md, once, by the ID in CLAUDE_CODE_SESSION_ID and the date. Without that variable, it
// lists none. The file mission.md without any lines does only this.
//
// One line for each thing: `opened`, `made`, `saved`, `updated`, `kept` for what was there already, `note`, or `refused`.
// It ends with 0 when all is there, 1 after a refusal, and 2 when the request is wrong. The same request twice changes
// nothing the second time, and two at once wait for each other.
//
// Needs Bun 1.3.8 or newer. No packages.
import { Database } from 'bun:sqlite'
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, normalize, sep } from 'node:path'

const NAMES = ['goal', 'new-goal', 'repo', 'new-branch', 'branch', 'from', 'status', 'next', 'log'] as const
export type Request = { file: string, body: string } & Partial<Record<typeof NAMES[number], string>>
export type Done = { code: 0 | 1, lines: string[] }
type Options = { today?: string, wait?: number, session?: string }

/** Names in a flat Mission that are not a repo's. */
const RESERVED = ['artifacts', 'decisions', 'handoffs', 'reports', 'scratch', 'sources', 'tickets']
/** Every folder that a Mission can have, so none of them is a name for a new Mission. */
const FOLDERS = [...RESERVED, 'building', 'planning', 'research', 'worktrees']
/** Where a result goes by its name, in a Mission with `layout: 2`. */
const PLACES = [
  { folder: 'research', names: /^(?:research|expedition|code|diagnosis|concepts|questionnaire|explanation|history)-./, such: 'research-<topic>.md, expedition-<topic>.md, code-<area>.md, diagnosis-<symptom>.md, concepts-<domain>.md, questionnaire-<topic>.md, explanation-<concept>.md, history-<topic>.md' },
  { folder: 'planning', names: /^(?:plan|map)\.md$|^(?:dream|critique|premortem|problem|options|names)-./, such: 'plan.md, map.md, dream-<topic>.md, critique-<topic>.md, premortem-<topic>.md, problem-<topic>.md, options-<topic>.md, names-<concept>.md' },
  { folder: 'building', names: /^(?:review|architecture|check)-./, such: 'review-<branch>.md, architecture-<area>.md, check-<skill>.md' },
]
const TICKETS_NEXT = 'take the next ready ticket, or check the goal when none is open'

class Refusal extends Error {}
class Wrong extends Error {}
const refuse = (why: string): never => { throw new Refusal(why) }
const wrong = (why: string): never => { throw new Wrong(why) }

/** Without the variables that would point git at another repo than the one in the folder. */
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))), LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }
const git = (at: string, ...args: string[]) => {
  const { status, stdout, stderr, error } = spawnSync('git', args, { cwd: at, encoding: 'utf8', maxBuffer: 1 << 26, env })
  const isMissing = (error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT'
  return { ok: error === undefined && status === 0, out: (stdout ?? '').trimEnd(), err: (isMissing ? 'git is not installed' : error?.message ?? stderr).trim(), isMissing }
}
/** With `/` also on Windows, so that a path reads the same in every file and in every shell. */
const plain = (path: string) => process.platform === 'win32' ? path.replaceAll('\\', '/') : path
const real = (path: string) => { try { return realpathSync.native(path) } catch { return path } }
const key = (path: string) => process.platform === 'win32' ? plain(real(path)).toLowerCase() : real(path)
const isSame = (a: string, b: string) => key(a) === key(b)
const isIn = (path: string, folder: string) => key(path).startsWith(`${key(folder)}${process.platform === 'win32' ? '/' : sep}`)
/** Also true for a link that leads nowhere, which `existsSync` does not see. */
const isTaken = (path: string) => { try { lstatSync(path); return true } catch { return false } }
/** A folder of the Mission. Refuses a link, because what goes through it lands somewhere else. */
const inside = (mission: string, folder: string) => {
  const at = join(mission, folder)
  if (folder !== '' && isTaken(at) && (!lstatSync(at).isDirectory() || real(at).toLowerCase() !== join(real(mission), folder).toLowerCase())) refuse(`${at} is a link or no folder, so a file in it would not lie in the Mission`)
  return at
}
const few = (all: string[]) => all.length > 5 ? `${all.slice(0, 5).join(', ')} and ${all.length - 5} more` : all.join(', ')

/** Git Bash on Windows writes `C:\\x` as `/c/x`, which no program outside it knows. */
const native = (path: string) => process.platform === 'win32' ? path.replace(/^\/([a-z])\//i, '$1:/') : path

export function parse(given: string, text: string): Request {
  const file = native(given)
  const all = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')
  const end = all.search(/^[ \t]*$/m), head = end < 0 ? all : all.slice(0, end)
  const request: Request = { file, body: end < 0 ? '' : all.slice(end).trim() }
  for (const line of head.split('\n').filter(Boolean)) {
    const [, name, value] = /^([a-z-]+):(.*)$/.exec(line) ?? []
    const known = NAMES.find(one => one === name) ?? wrong(`the line "${line}" is none of ${NAMES.map(one => `\`${one}:\``).join(', ')}. An empty line comes before the result`)
    if (request[known] !== undefined) wrong(`\`${known}:\` stands there twice`)
    if (value!.trim() === '') wrong(`\`${known}:\` is empty`)
    request[known] = value!.trim()
  }
  if (!isAbsolute(file)) wrong(`${file} is not a full path`)
  if (file.split(/[\\/]/).includes('..')) wrong(`${file} holds \`..\`. Give the path without it`)
  if (process.platform !== 'win32' && file.includes('\\')) wrong(`${file} holds a backslash. Write \`/\` between folders`)
  request.file = normalize(file)
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]*\.md$/u.test(basename(file))) wrong(`${basename(file)} is no name for a Workflow File, such as plan.md`)
  const isResult = basename(file) !== 'mission.md'
  if (isResult) for (const name of ['status', 'next', 'log'] as const) if (request[name] === undefined) wrong(`a result needs \`${name}:\``)
  if (isResult && request.body === '') wrong('there is no result after the empty line')
  if (isResult && request.body.startsWith('---\n')) wrong('the result has opening lines of its own. Leave them out, because this script writes them')
  if (!isResult && request.body !== '') wrong('there is a result, but mission.md is no file for one. Give the result its own file name')
  if (!isResult && request.status !== undefined) wrong('`status:` is for a result. This script changes no status of a Mission')
  if (request.status !== undefined && !['open', 'done'].includes(request.status)) wrong('`status:` is open or done')
  if (request['new-goal'] !== undefined && request['new-goal'] !== 'yes') wrong('`new-goal:` is yes, or it is left out')
  if (request['new-branch'] !== undefined && request.branch !== undefined) wrong('give `new-branch:` or `branch:`, not both')
  if ((request['new-branch'] ?? request.branch) !== undefined && request.repo === undefined) wrong('a worktree needs `repo:`')
  if ((request['new-branch'] === undefined) !== (request.from === undefined)) wrong('`new-branch:` and `from:` go together')
  if (request.repo !== undefined) request.repo = native(request.repo)
  if (request.repo !== undefined && !isAbsolute(request.repo)) wrong(`${request.repo} is not a full path`)
  return request
}

/** The Mission that a file belongs to, and the folder in it that the path names. */
function locate(file: string): { mission: string, given: string } {
  const parent = dirname(file), isFolder = (at: string) => FOLDERS.includes(basename(at).toLowerCase())
  let at = parent
  while (!isTaken(join(at, 'mission.md')) && isFolder(at)) at = dirname(at)
  if (isTaken(join(at, 'mission.md'))) return { mission: at, given: plain(parent.slice(at.length)).replace(/^\//, '') }
  // Further up, only one in the form counts: a project can have a mission.md of its own.
  for (let up = dirname(at); up !== dirname(up); up = dirname(up)) {
    const index = join(up, 'mission.md'), text = isTaken(index) && lstatSync(index).isFile() ? readFileSync(index, 'utf8').replaceAll('\r\n', '\n') : ''
    if (field(text, 'status') !== undefined && part(text.split('\n'), 'Log')) refuse(`${parent} lies inside the Mission ${up}, and is no folder for a result`)
  }
  if (isFolder(parent)) refuse(`\`${basename(parent)}\` is a folder in a Mission and no name for one, and there is no Mission around it. To open one, give the file directly in it, as in <full path of the Mission>/${basename(file)}: this script finds the folder`)
  return { mission: parent, given: '' }
}

/** Whether a folder without a mission.md was made before `layout: 2`: something lies where only the flat layout puts it. */
const isFlat = (mission: string) => existsSync(mission) && readdirSync(mission, { withFileTypes: true }).some(one =>
  ['tickets', 'decisions', 'sources', 'reports'].includes(one.name) || /\.md$/.test(one.name) || isTaken(join(mission, one.name, '.git')))

/** What lies in a Mission where only `layout: 2` puts it. */
const layered = (mission: string) => ['research', 'planning', 'building', 'worktrees'].find(folder => {
  const at = join(mission, folder)
  if (!isTaken(at) || !lstatSync(at).isDirectory() || isTaken(join(at, '.git'))) return false
  return readdirSync(at).some(name => folder === 'worktrees' ? isTaken(join(at, name, '.git')) : PLACES.some(one => one.folder === folder && one.names.test(name)))
})

/** The folder in the Mission where a result belongs. Refuses another one. */
function folderOf(name: string, given: string, isNew: boolean): string {
  const place = PLACES.find(one => one.names.test(name))
  if (/(?:^|\/)(?:artifacts|decisions|handoffs|reports|scratch|sources|tickets|worktrees)$/i.test(given)) refuse(`this script saves no file in ${given}/. Such a file has a form of its own, so write it by hand`)
  if (isNew && place === undefined) refuse(`\`${name}\` is no name for a result, so it has no place. Take one of these: ${PLACES.map(one => `${one.such} in ${one.folder}/`).join('; ')}`)
  const folder = isNew ? place!.folder : ''
  if (given !== '' && given.toLowerCase() !== folder) refuse(isNew ? `\`${name}\` belongs in ${folder}/ and not in ${given}/` : `this Mission has the flat layout, so \`${name}\` lies directly in it and not in ${given}/`)
  return folder
}

type Tree = { path: string, branch?: string, isBare: boolean }
type Repo = { at: string, main: string, trees: Tree[], branch: string }

/** The main checkout, which is the same from every worktree. Undefined when the folder is in no repo. */
function repoAt(at: string, needed: boolean): Repo | undefined {
  if (!existsSync(at)) refuse(`the folder ${at} does not exist`)
  const top = git(at, 'rev-parse', '--show-toplevel')
  if (!top.ok) {
    const isNone = /not a git repository/.test(top.err) || top.isMissing
    if (isNone && !needed) return undefined
    refuse(`${isNone && !top.isMissing ? `there is no git repo in ${at}` : `git cannot read the repo in ${at}: ${top.err}`}`)
  }
  const trees = git(at, 'worktree', 'list', '--porcelain').out.split(/\n\n+/).filter(Boolean).map(part => ({
    path: /^worktree (.*)$/m.exec(part)?.[1] ?? '', branch: /^branch refs\/heads\/(.*)$/m.exec(part)?.[1], isBare: /^bare$/m.test(part),
  }))
  const first = trees[0]
  const main = first !== undefined && !first.isBare && existsSync(join(first.path, '.git')) ? first.path : top.out
  const head = git(main, 'symbolic-ref', '--quiet', '--short', 'HEAD')
  return { at, main, trees, branch: head.ok ? head.out : `no branch, at ${git(main, 'rev-parse', '--short', 'HEAD').out || 'no commit'}` }
}

type Place = { path: string, branch: string, isThere: boolean, start?: string, add?: string[] }

/** Where the worktree goes and how git makes it, or the one that is there already. Changes nothing. */
function place(mission: string, repo: Repo, request: Request, isNewLayout: boolean): Place {
  const branch = (request['new-branch'] ?? request.branch)!, isNew = request['new-branch'] !== undefined
  const checked = git(repo.main, 'check-ref-format', '--branch', branch)
  if (!checked.ok || checked.out !== branch) refuse(`\`${branch}\` is no name for a branch`)
  const holder = repo.trees.find(one => one.branch === branch)
  if (holder !== undefined) {
    if (!existsSync(holder.path)) refuse(`git still knows a worktree of \`${branch}\` at ${holder.path}, but its folder is gone`)
    if (!isIn(holder.path, mission)) refuse(`the branch \`${branch}\` is checked out in ${holder.path}, and git allows a branch in only one place`)
    return { path: holder.path, branch, isThere: true }
  }
  const has = git(repo.main, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`).ok
  if (isNew && has) refuse(`the branch \`${branch}\` exists already. Give it as \`branch:\` to go on with it, or take another name`)
  if (!isNew && !has) refuse(`the repo has no branch \`${branch}\` of its own`)
  const from = request.from ?? ''
  const commit = from.startsWith('-') ? undefined : git(repo.main, 'rev-parse', '--verify', '--quiet', `${from}^{commit}`)
  if (isNew && !commit?.ok) refuse(`the repo has no commit \`${from}\` to start from`)
  const base = basename(repo.main).replace(/\.git$/, ''), long = `${base}-${branch.replaceAll('/', '-')}`
  const at = isNewLayout ? inside(mission, 'worktrees') : mission
  const name = [base, long].find(one => (isNewLayout || !RESERVED.includes(one.toLowerCase())) && !isTaken(join(at, one)))
    ?? refuse(`${join(at, base)} and ${join(at, long)} are taken`)
  const path = join(at, name)
  return isNew
    ? { path, branch, isThere: false, start: `${from} (${commit!.out.slice(0, 7)})`, add: ['--no-track', '-b', branch, path, commit!.out] }
    : { path, branch, isThere: false, add: [path, branch] }
}

const FORM = /^---\n([\s\S]*?\n)---\n/
const field = (text: string, name: string) => new RegExp(`^${name}: (.*)$`, 'm').exec(FORM.exec(text)?.[1] ?? '')?.[1]?.trim()
const asForm = (status: string, today: string, next: string, rest: string, more = '') => `---\nstatus: ${status}\nupdated: ${today}\nnext: ${next}\n${more}---\n\n${rest.trim()}\n`

/** The lines of a part of mission.md, from the first line after its heading to the last one that is not empty. */
function part(lines: string[], heading: string): { from: number, to: number } | undefined {
  const at = lines.findIndex(line => line.trimEnd() === `## ${heading}`)
  if (at < 0) return undefined
  const next = lines.findIndex((line, i) => i > at && line.startsWith('## '))
  let to = next < 0 ? lines.length : next
  while (to > at + 1 && lines[to - 1]!.trim() === '') to--
  return { from: at + 1, to }
}
function append(text: string, heading: string, line: string): string {
  const lines = text.split('\n'), { from, to } = part(lines, heading)!
  lines.splice(to, 0, ...(from === to ? ['', line] : [line]))
  return lines.join('\n')
}
const within = (text: string, heading: string) => { const lines = text.split('\n'), found = part(lines, heading); return found ? lines.slice(found.from, found.to) : [] }

/** Whether a folder is one of the checkouts of the repo or lies in one, and not in another repo inside it. */
const isOf = (repo: Repo, folder: string) => {
  const trees = [repo.main, ...repo.trees.map(one => one.path)]
  if (trees.some(one => isSame(folder, one))) return true
  if (!trees.some(one => isIn(folder, one))) return false
  // Git can say nothing of a folder that is gone, so there the path decides.
  const top = existsSync(folder) ? git(folder, 'rev-parse', '--show-toplevel').out : repo.main
  return trees.some(one => isSame(top, one))
}

/** The open Missions in the home that name this repo or a folder in it, this folder without a repo, or none when there is none. */
const openFor = (home: string, at: Repo | string | undefined) => readdirSync(home).flatMap(name => {
  const index = join(home, name, 'mission.md')
  let text: string
  try { text = readFileSync(index, 'utf8').replaceAll('\r\n', '\n') } catch { return [] }
  if (field(text, 'status') !== 'open') return []
  const places = within(text, 'Repos').flatMap(line => /^- `?(.*?)`?(?:, branch .*)?$/.exec(line.trim())?.[1] ?? [])
  if (!places.some(one => at === undefined ? one === 'none' : isAbsolute(one) && (typeof at === 'string' ? isSame(one, at) : isOf(at, one)))) return []
  return [`${plain(join(home, name))}, for the goal: ${/^# (.*)$/m.exec(text)?.[1]?.trim() ?? 'none given'}`]
})

/** Adds the session to the list in mission.md, which stands above the log. The same text when it is there already. */
function withSession(text: string, session: string, today: string): string {
  if (within(text, 'Sessions').some(line => line.endsWith(`: ${session}`))) return text
  if (part(text.split('\n'), 'Sessions')) return append(text, 'Sessions', `- ${today}: ${session}`)
  return text.replace(/^## Log *$/m, log => `## Sessions\n\n- ${today}: ${session}\n\n${log}`)
}

const hasOpenTickets = (mission: string, isNewLayout: boolean) => (isNewLayout ? ['building/tickets', 'planning/decisions'] : ['tickets', 'decisions']).some(folder => {
  const at = join(mission, folder)
  return existsSync(at) && readdirSync(at).some(name => /^\d.*\.md$/.test(name) && !['done', 'dropped'].includes(field(readFileSync(join(at, name), 'utf8').replaceAll('\r\n', '\n'), 'status') ?? ''))
})

function work(request: Request, today: string, session: string, lines: string[]): void {
  const { mission, given } = locate(request.file), home = dirname(mission), index = join(mission, 'mission.md'), name = basename(request.file)
  const isResult = name !== 'mission.md'
  if (!isResult && given !== '') refuse(`mission.md lies directly in the Mission, and not in ${given}/`)

  // First of all, because the lock lies there too.
  if (!isTaken(join(home, '.gitignore')) && git(home, 'rev-parse', '--is-inside-work-tree').out === 'true') {
    writeFileSync(join(home, '.gitignore'), '*\n', { flag: 'wx' })
    lines.push(`made: ${plain(join(home, '.gitignore'))}, because the home of Missions lies in a repo`)
  }
  // Everything that can be in the way is looked at first, so that a refusal leaves nothing half done.
  if (existsSync(join(mission, '.git'))) refuse(`${mission} is a checkout of a repo, and not a Mission`)
  const raw = isTaken(index) ? lstatSync(index).isFile() ? readFileSync(index, 'utf8') : refuse(`${index} is no plain file`) : undefined
  const old = raw?.replaceAll('\r\n', '\n')
  if (old === undefined && (request.goal === undefined || request.next === undefined)) refuse(`there is no Mission in ${mission}. To open one, give \`goal:\` and \`next:\``)
  if (old !== undefined) {
    const status = field(old, 'status'), goal = /^# (.*)$/m.exec(old)?.[1]?.trim()
    if (status === undefined || field(old, 'updated') === undefined || field(old, 'next') === undefined || !part(old.split('\n'), 'Repos') || !part(old.split('\n'), 'Log')) refuse(`${index} does not have the form of a mission.md`)
    if (status !== 'open') refuse(`the Mission is ${status}. Open it again first`)
    if (request.goal !== undefined && request.goal !== goal) refuse(`${mission} belongs to another goal: ${goal}. Take another name, or leave \`goal:\` out if this work is part of it`)
  }
  const layout = old === undefined ? isFlat(mission) ? undefined : '2' : field(old, 'layout')
  if (layout !== undefined && layout !== '2') refuse(`${index} has \`layout: ${layout}\`, which this version of Lucid does not know. Update Lucid`)
  const isNewLayout = layout === '2', lost = old !== undefined && !isNewLayout ? layered(mission) : undefined
  if (lost !== undefined) refuse(`${index} has no line \`layout: 2\`, but ${lost}/ holds what only that layout puts there. If the line was lost, put it back below \`next:\``)
  // From here on, the file is where it belongs, also when the request named only the Mission and the file.
  const file = isResult ? join(inside(mission, folderOf(name, given, isNewLayout)), name) : index
  let isSaved = false
  if (isResult && isTaken(file)) {
    const there = lstatSync(file).isFile() ? readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : ''
    isSaved = field(there, 'status') === request.status && there.replace(FORM, '').trim() === request.body
    if (!isSaved) refuse(`${file} exists already with another content, and this script changes no result`)
  }
  const branch = request['new-branch'] ?? request.branch
  const repo = request.repo === undefined ? undefined : repoAt(request.repo, branch !== undefined)
  // A folder that holds work already is the Mission of that work, also without a mission.md.
  if (old === undefined && request['new-goal'] === undefined && !isFlat(mission) && layered(mission) === undefined) {
    const open = openFor(home, repo ?? request.repo)
    if (open.length > 0) {
      lines.push(...open.map(one => `note: open is ${one}`))
      refuse(`${request.repo === undefined ? 'without a repo' : 'for this repo'}, the Missions above are open. If one of them has this goal, also in other words, give its path and leave \`goal:\` out. If none has, add the line \`new-goal: yes\`. Decide this without a question to the user`)
    }
  }
  const tree = repo !== undefined && branch !== undefined ? place(mission, repo, request, isNewLayout) : undefined

  const isFresh = !existsSync(mission), hadTrees = isTaken(join(mission, 'worktrees'))
  mkdirSync(mission, { recursive: true })
  if (tree?.isThere) lines.push(`kept: the worktree ${plain(tree.path)}, on the branch \`${tree.branch}\``)
  else if (tree !== undefined) {
    const added = git(repo!.main, 'worktree', 'add', ...tree.add!)
    // Git also says no after it made the worktree, when a hook of the repo fails.
    const isMade = added.ok || existsSync(join(tree.path, '.git')) && git(tree.path, 'symbolic-ref', '--quiet', '--short', 'HEAD').out === tree.branch
    if (!isMade) {
      const hasBranch = tree.start !== undefined && git(repo!.main, 'rev-parse', '--verify', '--quiet', `refs/heads/${tree.branch}`).ok
      // Only an empty folder that this run made goes. `rmdir` takes no other.
      if (!hadTrees) try { rmdirSync(join(mission, 'worktrees')) } catch {}
      if (isFresh) try { rmdirSync(mission) } catch {}
      refuse(`git did not make the worktree ${plain(tree.path)}: ${added.err}${hasBranch ? `. The branch \`${tree.branch}\` is there now, so give it as \`branch:\` the next time` : ''}`)
    }
    lines.push(`made: the worktree ${plain(tree.path)}, on the ${tree.start ? 'new ' : ''}branch \`${tree.branch}\`${tree.start ? `, from ${tree.start}` : ''}`)
    if (!added.ok) lines.push(`note: git made it, but reported a failure, such as one of a hook: ${added.err}`)
  }
  if (tree !== undefined) {
    const changed = git(repo!.main, '-c', 'core.quotePath=false', 'status', '--porcelain').out.split('\n').filter(Boolean).map(line => line.slice(3))
    if (changed.length > 0) lines.push(`note: uncommitted changes stay in ${plain(repo!.main)}: ${few(changed)}`)
    const ignored = git(repo!.main, '-c', 'core.quotePath=false', 'ls-files', '--others', '--ignored', '--exclude-standard', '--directory').out.split('\n').filter(Boolean)
    if (ignored.length > 0 && !tree.isThere) lines.push(`note: git ignores these, so the worktree does not have them: ${few(ignored)}`)
  }

  if (isSaved) lines.push(`kept: ${plain(file)}, which holds this result already`)
  else if (isResult) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, asForm(request.status!, today, request.next!, request.body), { flag: 'wx' })
    lines.push(`saved: ${plain(file)}, ${request.status}`)
  }

  const line = repo === undefined ? request.repo && `- ${plain(request.repo)}`
    : `- ${plain(repo.main)}, branch \`${tree?.branch ?? repo.branch}\`${tree ? `, worktree ${plain(tree.path)}` : ''}`
  const entry = request.log !== undefined ? isResult && !request.log.includes(name) ? `${request.log} (${name})` : request.log
    : tree && !tree.isThere ? `Made the worktree ${plain(tree.path)} on the branch \`${tree.branch}\`${tree.start ? `, from ${tree.start}` : ''}` : old === undefined ? 'Opened the Mission' : undefined
  if (old === undefined) {
    const bare = `# ${request.goal}\n\n## Repos\n\n${line ?? '- none'}\n\n## Log\n\n- ${today}: ${entry}`
    const text = session === '' ? bare : withSession(bare, session, today)
    writeFileSync(index, asForm('open', today, hasOpenTickets(mission, isNewLayout) ? TICKETS_NEXT : request.next!, text, isNewLayout ? 'layout: 2\n' : ''), { flag: 'wx' })
    lines.push(`opened: ${plain(index)}`)
    return
  }
  let text = old
  const added: string[] = []
  if (line !== undefined && !within(text, 'Repos').some(one => !one.includes('Removed on') && (one === line || (tree === undefined && one.startsWith(`${line},`))))) {
    text = append(text, 'Repos', line)
    added.push('the repo')
  }
  if (entry !== undefined && !within(text, 'Log').some(one => one.replace(/^- \d{4}-\d{2}-\d{2}: /, '') === entry)) {
    text = append(text, 'Log', `- ${today}: ${entry}`)
    added.push('a line in the log')
  }
  const listed = session === '' ? text : withSession(text, session, today)
  if (listed !== text) added.push('this session')
  text = listed
  const next = request.next === undefined ? undefined : hasOpenTickets(mission, isNewLayout) ? TICKETS_NEXT : request.next
  if (next !== undefined && next !== field(text, 'next')) added.push('the next step')
  if (added.length === 0) { lines.push(`kept: ${plain(index)}, which says all this already`); return }
  text = text.replace(FORM, head => {
    const set = (from: string, name: string, value: string) => from.replace(new RegExp(`^${name}: .*$`, 'm'), () => `${name}: ${value}`)
    return next === undefined ? set(head, 'updated', today) : set(set(head, 'updated', today), 'next', next)
  })
  // Written beside it and then put in its place, so that nobody ever reads half a file.
  const beside = join(mission, `.mission-${process.pid}.tmp`)
  writeFileSync(beside, raw!.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text, { flag: 'wx' })
  renameSync(beside, index)
  lines.push(`updated: ${plain(index)}: ${added.join(', ')}`)
}

export function save(request: Request, { today = new Date().toLocaleDateString('sv-SE'), wait = 60_000, session = process.env.CLAUDE_CODE_SESSION_ID ?? '' }: Options = {}): Done {
  const lines: string[] = []
  let lock: Database | undefined
  try {
    const home = dirname(locate(request.file).mission)
    mkdirSync(home, { recursive: true })
    // The system frees this lock when the process ends, also when it is killed. The file itself stays empty.
    lock = new Database(join(home, '.lock'), { create: true, readwrite: true })
    lock.run(`PRAGMA busy_timeout = ${wait}`)
    try { lock.run('BEGIN EXCLUSIVE') } catch (error) {
      if (!/locked|busy/i.test((error as Error).message)) throw error
      refuse(`another run is still at work in ${plain(home)}. Try again when it is done`)
    }
    // Only an ID goes into the file, whatever the variable holds.
    work(request, today, /^[\w-]{1,64}$/.test(session) ? session : '', lines)
    return { code: 0, lines }
  } catch (error) {
    const hasChanged = lines.some(line => !/^(kept|note):/.test(line))
    lines.push(`refused: ${(error as Error).message}. ${hasChanged ? 'What the lines above name is done, and the rest is not' : 'Nothing was changed'}.`)
    return { code: 1, lines }
  } finally {
    lock?.close()
  }
}

if (import.meta.main) {
  const [file, ...rest] = process.argv.slice(2)
  let request: Request
  try {
    if (file === undefined || rest.length > 0) wrong('it takes one path, and the request on its standard input')
    if (process.stdin.isTTY) wrong('there is no request on its standard input')
    request = parse(file!, await Bun.stdin.text())
  } catch (error) {
    if (!(error instanceof Wrong)) throw error
    console.error(`wrong request: ${error.message}. Nothing was changed.`)
    process.exit(2)
  }
  const { code, lines } = save(request)
  // Each on one line, because a file name or git could write lines of its own.
  for (const line of lines) console.log(line.replaceAll(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' '))
  process.exit(code)
}
