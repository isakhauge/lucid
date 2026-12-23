// generated-from: shared/scripts/stop.ts by `harness vendor`. Edit the source, then run `harness vendor`.
// Stops a version of a design that runs, with everything it started, and nothing else.
//
//   bun --cwd=/ stop.ts <note.md>
//
// run.ts of building-prototype-design starts it, and keeps what is needed to stop it in a folder beside the note,
// `.<name>.run/`. Behind the wall on macOS, a process cannot hide from this. Without a wall, one can.
//
// Needs Bun 1.3.8 or newer. No packages.
import { dlopen, ptr } from 'bun:ffi'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, sep } from 'node:path'

/** The home and the temporary files of a prototype behind the wall, in its folder. It goes when the prototype has ended. */
export const OWN = '.lucid-run'
export type State = { id: string, folder?: string, wall?: boolean, pid?: number, born?: string, port?: number, asked?: { key: string, yes: string } }

/** The two system calls of macOS that the wall needs, without starting a program. */
export const mac = (() => {
  let calls: { check: (pid: number, path: string) => number, pids: () => number[] } | undefined
  return () => calls ??= (() => {
    // sandbox_check takes the path as a variadic argument, and on Apple silicon those are on the stack, after eight registers.
    const fill = process.arch === 'arm64' ? 5 : 0
    const { symbols } = dlopen('/usr/lib/libSystem.B.dylib', {
      sandbox_check: { args: ['i32', 'ptr', 'i32', ...Array<'i64'>(fill).fill('i64'), 'ptr'], returns: 'i32' },
      proc_listallpids: { args: ['ptr', 'i32'], returns: 'i32' },
    })
    const text = (value: string) => Buffer.from(`${value}\0`)
    const operation = text('file-read-data'), PATH_QUIETLY = 1 | 0x40000000, found = new Int32Array(1 << 17)
    return {
      check: (pid, path) => { const at = text(path); return (symbols.sandbox_check as unknown as (...args: unknown[]) => number)(pid, ptr(operation), PATH_QUIETLY, ...Array(fill).fill(0), ptr(at)) },
      pids: () => [...found.subarray(0, symbols.proc_listallpids(ptr(found), found.byteLength))].filter(pid => pid > 1),
    }
  })()
})()
/**
 * Whether a process runs behind the wall of this version, on macOS. A process cannot leave its sandbox or hide it, also
 * not one that outlives its parent. The wall denies the marker and allows the file beside it. An app in a sandbox of
 * its own can read neither, and any other process can read both, so this pair fits only what the script started.
 */
export const marked = (marker: string, pid: number) =>
  mac().check(pid, marker) === 1 && mac().check(pid, join(dirname(marker), 'settings.json')) === 0
const allMarked = (marker: string) => mac().pids().filter(pid => pid !== process.pid && marked(marker, pid))

/** Freezes everything behind the wall before it ends it, so that nothing can start another process meanwhile. */
async function endMarked(marker: string): Promise<number> {
  const seen = new Set<number>()
  for (const until = Date.now() + 60_000; Date.now() < until; await Bun.sleep(20)) {
    for (let calm = 0; calm < 3;) {
      const fresh = allMarked(marker).filter(pid => !seen.has(pid))
      calm = fresh.length === 0 ? calm + 1 : 0
      for (const pid of fresh) { signal(pid, 'SIGSTOP'); seen.add(pid) }
      if (Date.now() > until) break
    }
    const left = allMarked(marker)
    if (left.length === 0) break
    for (const pid of left) signal(pid, 'SIGKILL')
    seen.clear()
  }
  return allMarked(marker).length
}

type Process = { pid: number, parent: number, born: string }
/** Every running process of this user, with the time it started. A number can be used again, the pair cannot. */
function processes(): Process[] {
  const { status, stdout } = spawnSync('ps', ['-axo', 'pid=,ppid=,uid=,stat=,lstart='], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', LC_ALL: 'C' }, maxBuffer: 1 << 26 })
  if (status !== 0) throw new Error('this computer does not show Lucid which processes run, as in a sandbox, so it could not stop it. Nothing was changed')
  return stdout.split('\n').flatMap(line => {
    const [, pid, parent, uid, state, born] = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.+?)\s*$/.exec(line) ?? []
    return born === undefined || Number(uid) !== process.getuid!() || state!.startsWith('Z') ? [] : [{ pid: Number(pid), parent: Number(parent), born }]
  })
}
/** The processes that still have the variable of this run in their environment. */
function named(id: string): Set<number> {
  const sign = `LUCID_RUN=${id}`
  if (process.platform === 'linux') {
    return new Set(readdirSync('/proc').filter(one => /^\d+$/.test(one)).filter(one => { try { return readFileSync(`/proc/${one}/environ`, 'utf8').split('\0').includes(sign) } catch { return false } }).map(Number))
  }
  const { stdout } = spawnSync('ps', ['-axEwwo', 'pid=,command='], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin' }, maxBuffer: 1 << 28 })
  return new Set(stdout.split('\n').filter(line => line.split(' ').includes(sign)).map(line => Number.parseInt(line, 10)))
}

/**
 * The apps of the user that a prototype without a wall opened, on macOS, with their descendants. The system starts such
 * an app and hands on the variable, so it looks like a part of the prototype, and it can hold work that is not saved.
 * An app in the folder of the prototype, or in a framework such as the one of Python, is no app of the user.
 */
function opened(state: State, all: Process[], names: Set<number>, known: Map<number, string>): Map<number, string> {
  const orphans = process.platform === 'darwin' ? all.filter(one => one.parent === 1 && names.has(one.pid) && known.get(one.pid) !== one.born) : []
  if (orphans.length === 0) return new Map()
  const { stdout } = spawnSync('ps', ['-o', 'pid=,comm=', '-p', orphans.map(one => one.pid).join(',')], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin' } })
  const apps = new Map(stdout.split('\n').flatMap(line => {
    const [, pid, path] = /^\s*(\d+)\s+(.+)$/.exec(line) ?? [], app = /^(.*?\.app)\/Contents\//.exec(path ?? '')?.[1]
    return app === undefined || app.includes('.framework/') || (state.folder !== undefined && app.startsWith(state.folder + sep)) ? [] : [[Number(pid), basename(app, '.app')] as const]
  }))
  for (let size = -1; size !== apps.size;) {
    size = apps.size
    for (const one of all) if (apps.has(one.parent) && !apps.has(one.pid)) apps.set(one.pid, apps.get(one.parent)!)
  }
  return apps
}

/** What runs because this script started it: its descendants, the processes behind its wall, and those with its variable. */
function running(state: State, marker: string, known: Map<number, string>, spared = new Set<string>()): Process[] {
  const all = processes()
  if (state.pid !== undefined && state.born !== undefined) known.set(state.pid, state.born)
  const isWalled = state.wall === true && process.platform === 'darwin'
  const names = isWalled ? new Set(allMarked(marker)) : named(state.id)
  const apps = isWalled ? new Map<number, string>() : opened(state, all, names, known)
  for (const [pid, app] of apps) { names.delete(pid); spared.add(app) }
  const ours = new Map(all.filter(one => one.pid !== process.pid && (known.get(one.pid) === one.born || names.has(one.pid))).map(one => [one.pid, one]))
  for (let size = -1; size !== ours.size;) {
    size = ours.size
    for (const one of all) if (ours.has(one.parent) && one.pid !== process.pid) ours.set(one.pid, one)
  }
  for (const one of ours.values()) known.set(one.pid, one.born)
  return [...ours.values()]
}
/** Whether anything of this version runs. */
export const isRunning = (state: State, marker: string) => process.platform === 'win32'
  ? state.pid !== undefined && state.born !== undefined && bornOnWindows(state.pid) === state.born : running(state, marker, new Map()).length > 0
const signal = (pid: number, name: NodeJS.Signals) => { try { process.kill(pid, name) } catch {} }

/** Ends everything that this version started, and nothing else. Gives the number of processes, and those that are left. */
export async function end(state: State, marker: string): Promise<{ ended: number, left: number, spared: string[] }> {
  if (process.platform === 'win32') {
    if (!isRunning(state, marker)) return { ended: 0, left: 0, spared: [] }
    const done = spawnSync('taskkill', ['/T', '/F', '/PID', String(state.pid)])
    return { ended: 1, left: done.status === 0 ? 0 : 1, spared: [] }
  }
  const known = new Map<number, string>(), spared = new Set<string>()
  let left = running(state, marker, known, spared)
  const ended = left.length
  if (state.wall && process.platform === 'darwin') {
    if (await endMarked(marker) > 0) return { ended, left: allMarked(marker).length, spared: [] }
    // Looked up again, because another program can have one of the numbers by now.
    left = running(state, marker, known)
  }
  for (const { pid } of left) signal(pid, 'SIGTERM')
  for (const until = Date.now() + 3000; left.length > 0 && Date.now() < until; left = running(state, marker, known)) await Bun.sleep(100)
  // Frozen first, so that none of them starts another one meanwhile.
  for (const until = Date.now() + 10_000; left.length > 0 && Date.now() < until; left = running(state, marker, known)) {
    for (const { pid } of left) signal(pid, 'SIGSTOP')
    for (const { pid } of left) signal(pid, 'SIGKILL')
    await Bun.sleep(50)
  }
  return { ended, left: left.length, spared: [...spared] }
}
const bornOnWindows = (pid: number) => spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).StartTime.Ticks`], { encoding: 'utf8' }).stdout.trim() || undefined
export const bornOf = (pid: number) => process.platform === 'win32' ? bornOnWindows(pid) : processes().find(one => one.pid === pid)?.born

/** The folder of run.ts for one version, beside its note and outside what the prototype can change. */
export function files(note: string) {
  const at = join(dirname(note), `.${basename(note, '.md')}.run`)
  return { at, state: join(at, 'state.json'), settings: join(at, 'settings.json'), log: join(at, 'log.txt') }
}
/** What is known about a version. A damaged file is no new version: something that nobody could stop may still run. */
export function load(path: string): State {
  if (!existsSync(path)) return { id: randomBytes(16).toString('hex') }
  try {
    const state = JSON.parse(readFileSync(path, 'utf8')) as State | null
    if (typeof state?.id === 'string') return state
  } catch {}
  throw new Error(`Lucid cannot read what it kept about this version, so it cannot tell whether it still runs, and changed nothing. End it yourself if it does, and then delete ${path}`)
}
/** Written beside it first, so that a crash cannot cut the file. */
export function save(path: string, state: State) {
  writeFileSync(`${path}.new`, JSON.stringify(state))
  renameSync(`${path}.new`, path)
}

/** Deletes a folder that a prototype wrote in, also when it took away its own right to change one. Follows no link. */
export function wipe(path: string) {
  const open = (at: string) => {
    if (!lstatSync(at, { throwIfNoEntry: false })?.isDirectory()) return
    chmodSync(at, 0o700)
    for (const one of readdirSync(at)) open(join(at, one))
  }
  open(path)
  rmSync(path, { recursive: true, force: true })
}
/** On one line, because a name that the prototype chose could write lines of its own. */
export const plain = (text: string) => text.replaceAll(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ')
export const sparedNote = (spared: string[]) => spared.length === 0 ? '' : `. Left open, because it looks like an app of yours that it opened: ${plain(spared.join(', '))}`

export async function stop(note: string): Promise<number> {
  const at = files(existsSync(note) ? realpathSync(note) : note)
  if (!existsSync(at.state)) { console.log('not running: Lucid started nothing for this version'); return 0 }
  const state = load(at.state)
  const { ended, left, spared } = await end(state, at.state)
  if (left > 0) throw new Error(`${left} of its processes are still running`)
  if (state.wall && state.folder) wipe(join(state.folder, OWN))
  console.log((ended === 0 ? 'not running' : `stopped: ${ended} of its processes`) + sparedNote(spared) + (state.wall || state.pid === undefined ? '' : '. It ran without a wall, so one that hid itself from Lucid could still run'))
  return 0
}

if (import.meta.main) {
  const [note, ...rest] = process.argv.slice(2)
  if (!note?.endsWith('.md') || rest.length > 0) {
    console.error('usage: bun --cwd=/ stop.ts <the full path of the note>')
    process.exit(2)
  }
  try {
    process.exit(await stop(note))
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
