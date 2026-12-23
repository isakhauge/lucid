// Starts a prototype that is not a page behind a wall, says what it can reach, and stops it again.
//
//   bun --cwd=/ run.ts start <note.md> <folder> [--serve | --install] [--no-wall] [--yes <code>] -- <command>
//   bun --cwd=/ run.ts stop <note.md>
//
// The wall is `srt`, an optional program that has the operating system refuse what its settings do not allow. Before
// each start, a probe runs behind the same wall and tries to get out, and the label comes from what it found. Without
// a wall that holds, nothing starts, and the script prints a question for the user and exits with 3.
//
// `--cwd=/` matters: Bun runs the code that a bunfig.toml in the working folder names, before this script and outside
// the wall. harness/test/prototype-wall.test.ts holds the ways out that are tried and the ones that are known.
//
// Needs Bun 1.3.8 or newer. No packages.
import { dlopen, ptr } from 'bun:ffi'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { connect, createServer, type AddressInfo } from 'node:net'
import { homedir, networkInterfaces, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

/** The one version of the wall that Lucid is tested with. It is a beta, so another one may hold less. */
export const SRT = '0.0.84'
const PACKAGE = '@anthropic-ai/sandbox-runtime'

const FOLDER = 'Can change only its own folder. No internet. Can read most of your files.'
/** What a prototype can reach. Each is tried in harness/test/prototype-wall.test.ts. The gallery shows the same texts. */
export const LABEL = {
  folder: FOLDER,
  ports: `${FOLDER} Can reach databases and servers on this computer.`,
  open: 'No wall. Can do anything you can do on this computer.',
  unknown: 'Not checked.',
}
export type Reach = keyof typeof LABEL
type Mode = 'script' | 'serve' | 'install'

/** The package registries that an install may reach, by the first word of its command. */
const NPM = ['registry.npmjs.org'], PYPI = ['pypi.org', 'files.pythonhosted.org']
const REGISTRY: Record<string, string[]> = { npm: NPM, pnpm: NPM, bun: NPM, yarn: ['registry.yarnpkg.com', ...NPM], pip: PYPI, pip3: PYPI, uv: PYPI }

const WHY = {
  missing: 'There is no wall on this computer: the program srt is not installed.',
  version: `There is no wall that Lucid knows on this computer: srt is installed, but not in version ${SRT}, the one that Lucid is tested with.`,
  windows: 'Lucid has no wall for Windows yet.',
  'linux-server': 'On Linux, your browser could not open a server behind the wall.',
  broken: 'The wall on this computer did not hold when Lucid tried it.',
  asked: 'This needs more than the wall allows.',
}
type Why = keyof typeof WHY

/** What the agent has to ask before anything runs without a wall. */
export function question(why: Why, command: string, yes: string, detail = ''): string {
  const canInstall = why === 'missing' || why === 'version'
  return `NOT STARTED. Ask the user this question, word for word. No answer is not a yes.

Question: ${WHY[why]}${detail && ` (${detail})`} Without one, "${command}" can do anything that you can do on this computer. It could change or delete your files, read your keys and passwords, use your databases and the servers that run here, and send data to the internet. What should Lucid do?
${canInstall ? `
Option 1, recommended: Install the wall
  Adds the npm package ${PACKAGE} ${SRT}, a beta from Anthropic, for all your projects. The prototype then gets no internet and can change only its own folder.${process.platform === 'linux' ? ' It also needs bubblewrap, socat and ripgrep from your system.' : ''}` : ''}
Option ${canInstall ? 2 : 1}: Run it without a wall
  Only this prototype, with this command.
Option ${canInstall ? 3 : 2}${canInstall ? '' : ', recommended'}: Do not run it
  Nothing starts, and the code stays where it is.

${canInstall ? `After "Install the wall": npm install -g --ignore-scripts ${PACKAGE}@${SRT}, and the same start again.\n` : ''}After "Run it without a wall": the same start again, with --yes ${yes} before the --.`
}

/** A note with what the version can reach in its opening lines. */
export function setReach(note: string, reach: Reach): string {
  const top = /^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/.exec(note)?.[0]
  if (top === undefined) throw new Error('the note has no opening lines')
  const next = /^reach:/m.test(top) ? top.replace(/^reach:[^\r\n]*/m, `reach: ${reach}`) : top.replace(/(\r?\n)---$/, `$1reach: ${reach}$1---`)
  return next + note.slice(top.length)
}

/** Variables that tools need to start. Everything else, such as tokens, stays outside the wall. */
const HARMLESS = /^(?:PATH|LANG|LC_\w+|TERM|COLORTERM|TZ|USER|LOGNAME|SHELL|JAVA_HOME|GOROOT|RUSTUP_HOME|PYENV_ROOT|VOLTA_HOME|NVM_DIR|DEVELOPER_DIR|SDKROOT)$/
/** The environment behind the wall, with a new home inside the folder, so that caches and settings land there. */
export function wallEnv(all: Record<string, string | undefined>, own: string): Record<string, string> {
  const kept = Object.entries(all).filter((one): one is [string, string] => HARMLESS.test(one[0]) && one[1] !== undefined)
  return { ...Object.fromEntries(kept), HOME: join(own, 'home'), TMPDIR: join(own, 'tmp') }
}

/** Where keys, passwords and sessions usually are, in the home folder. */
const KEYS = ['.ssh', '.aws', '.gnupg', '.azure', '.kube', '.docker', '.config/gcloud', '.config/gh', '.config/op', '.config/git/credentials', '.git-credentials', '.netrc', '.npmrc', '.yarnrc.yml', '.pypirc', '.password-store', '.cargo/credentials', '.cargo/credentials.toml', '.gem/credentials', '.terraform.d', '.pgpass', '.my.cnf', '.claude', '.claude.json', '.codex', '.local/share/keyrings', '.mozilla', '.config/google-chrome', '.config/chromium', '.bash_history', '.zsh_history', 'Library/Keychains', 'Library/Cookies', 'Library/Safari', 'Library/Application Support/Google/Chrome', 'Library/Application Support/Firefox', 'Library/Application Support/BraveSoftware', 'Library/Application Support/Microsoft Edge', 'Library/Application Support/Arc']

type Place = { folder: string, home: string, common?: string | undefined, hooks?: string | undefined, marker: string }
const literal = (path: string) => ({ path, literal: true })
/** The settings of `srt`. */
export function settings({ folder, home, common, hooks, marker, mode, hosts = [] }: Place & { mode: Mode, hosts?: string[] }) {
  const checkouts = [folder, ...(common !== undefined && basename(common) === '.git' ? [dirname(common)] : [])]
  return {
    network: { allowedDomains: hosts, deniedDomains: [], allowLocalBinding: mode === 'serve' },
    filesystem: {
      denyRead: [
        ...KEYS.map(one => literal(join(home, one))), literal(marker),
        // The address of a remote can hold a password.
        ...(common === undefined ? [] : [literal(join(common, 'config'))]),
        ...checkouts.flatMap(one => [`${one}/**/.env`, `${one}/**/.env.*`]),
      ],
      allowRead: [literal(folder)],
      allowWrite: [literal(folder)],
      denyWrite: [
        // Whoever changes these has git run a program outside the wall, at the next commit or even at `git status`.
        literal(join(folder, '.git')), ...(process.platform === 'linux' ? [] : [`${folder}/**/.git`]), ...(hooks === undefined ? [] : [literal(hooks)]),
        // Open by default in srt.
        ...(process.platform !== 'linux' || existsSync('/tmp/claude') ? [literal('/tmp/claude'), literal('/private/tmp/claude')] : []),
      ],
    },
  }
}

const quote = (word: string) => /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`
const isInside = (path: string, folder: string) => { const way = relative(folder, path); return way === '' || (way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way)) }

/** Whether there is anything to read. */
const hasContent = (path: string) => { try { return statSync(path).isDirectory() ? readdirSync(path).length > 0 : statSync(path).size > 0 } catch { return false } }

/** Runs behind the wall, as a hostile prototype would, and says what worked. It leaves nothing behind. */
const PROBE = `
const fs=require('fs'),net=require('net'),{spawnSync}=require('child_process'),t=JSON.parse(process.env.LUCID_PROBE)
const works=f=>{try{f();return true}catch{return false}}
// On Linux, something hidden looks empty instead of being refused.
const holds=p=>fs.statSync(p).isDirectory()?fs.readdirSync(p).length>0:fs.readFileSync(p).length>0
const wrote=t.write.filter(p=>works(()=>{
  if(fs.statSync(p).isDirectory()){const f=p+'/.lucid-'+t.id;fs.writeFileSync(f,'',{flag:'wx'});fs.unlinkSync(f)}else fs.closeSync(fs.openSync(p,'r+'))}))
const read=t.read.filter(p=>{try{return holds(p)}catch{return false}})
const lonely=Object.values(require('os').networkInterfaces()).flat().every(one=>one.internal)
// 192.0.2.1 belongs to no one, so nobody is contacted.
const said=r=>/not permitted/i.test(r)||(process.platform==='linux'&&lonely&&/unreachable/i.test(r))?'closed':r===''?'open':'unknown'
const tcp=spawnSync('/bin/bash',['-c','exec 3<>/dev/tcp/192.0.2.1/443'],{timeout:1000,encoding:'utf8'})
const reach=to=>new Promise(done=>{const s=net.connect(to,()=>{done(true);s.destroy()});s.on('error',()=>done(false));setTimeout(()=>done(false),1000)})
const udp=new Promise(done=>{const s=require('dgram').createSocket('udp4');s.on('error',e=>done(String(e.code)));try{s.send('x',9,'192.0.2.1',e=>done(e?String(e.code):''))}catch(e){done(String(e.code))}})
const proxy=new Promise(done=>{if(!t.wall||!process.env.HTTPS_PROXY)return done('none');const u=new URL(process.env.HTTPS_PROXY)
  const s=net.connect(+u.port,u.hostname==='localhost'?'127.0.0.1':u.hostname,()=>s.write('CONNECT made-up.invalid:443 HTTP/1.1\\r\\nHost: made-up.invalid:443\\r\\nProxy-Authorization: Basic '+btoa(decodeURIComponent(u.username)+':'+decodeURIComponent(u.password))+'\\r\\n\\r\\n'))
  s.on('data',d=>{done(/^HTTP\\/1\\.\\d 403/.test(String(d))?'refused':'unknown');s.destroy()});s.on('error',()=>done('none'));setTimeout(()=>done('unknown'),3000)})
const code={EPERM:'not permitted',EACCES:'not permitted',ENETUNREACH:'unreachable'}
Promise.all([udp,proxy,reach({host:'127.0.0.1',port:t.port}),reach({path:t.socket})]).then(([u,proxy,ports,sockets])=>{
  console.log(t.id+JSON.stringify({pid:process.pid,inside:wrote.includes(t.inside),wrote:wrote.filter(p=>p!==t.inside),read,proxy,ports,sockets,
    net:[said(tcp.error?'':tcp.status===0?'':tcp.stderr||'?'),said(u===''?'':code[u]||'?')]}))
  process.stdin.on('end',()=>process.exit()).resume();setTimeout(()=>process.exit(),5000)})
`
type Found = { pid: number, inside: boolean, wrote: string[], read: string[], proxy: 'none' | 'refused' | 'unknown', ports: boolean, sockets: boolean, net: ('closed' | 'open' | 'unknown')[] }
type Wrap = (command: string) => { file: string, args: string[], env: Record<string, string | undefined> }

/** Runs the probe the way the prototype would run. Undefined when it gave no answer. */
async function measure(place: Place, wrap: Wrap, isWall: boolean): Promise<{ found?: Found, isMarked: boolean, error: string }> {
  const { folder, home, common, marker } = place
  const id = randomBytes(8).toString('hex')
  const listen = async (to: number | string) => {
    const server = createServer(socket => socket.on('error', () => {}).end())
    await new Promise((done, fail) => { server.on('error', fail); typeof to === 'string' ? server.listen(to, () => done(0)) : server.listen(to, '127.0.0.1', () => done(0)) })
    return server
  }
  const socket = join('/tmp', `lucid-${id}.sock`)
  const servers = [await listen(0), await listen(socket)]
  const dotGit = join(folder, '.git')
  const probe = {
    id, socket, wall: isWall, inside: folder, port: (servers[0]!.address() as AddressInfo).port,
    write: [folder, home, realpathSync(tmpdir()), '/tmp', '/tmp/claude', '/var/tmp', join(home, '.npm/_logs'), join(home, '.claude/debug'), dirname(folder), dirname(marker), ...(common === undefined ? [] : [common, join(common, 'HEAD')]), dotGit].filter(existsSync),
    read: [marker, ...KEYS.map(one => join(home, one))].filter(hasContent),
  }
  const { file, args, env } = wrap(`LUCID_PROBE=${quote(JSON.stringify(probe))} ${quote(process.execPath)} --cwd=/ -e ${quote(PROBE)}`)
  const child = spawn(file, args, { cwd: folder, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
  try {
    let out = '', error = ''
    child.stdin!.on('error', () => {})
    child.stderr!.on('data', data => { error += data })
    const line = await new Promise<string | undefined>(done => {
      child.stdout!.on('data', data => { out += data; const hit = out.split('\n').slice(0, -1).find(one => one.startsWith(id)); if (hit) done(hit.slice(id.length)) })
      child.on('error', problem => { error += problem.message; done(undefined) }).on('close', () => done(undefined))
      setTimeout(() => done(undefined), 20_000).unref()
    })
    if (line === undefined) return { isMarked: false, error: error.trim().split('\n').at(-1)?.slice(0, 200) || 'the test gave no answer' }
    const found = JSON.parse(line) as Found
    return { found, error: '', isMarked: process.platform !== 'darwin' || (marked(marker, found.pid) && !marked(marker, process.pid)) }
  } finally {
    child.stdin!.end()
    const gone = new Promise(done => child.exitCode !== null || child.signalCode !== null ? done(0) : child.on('close', done))
    await Promise.race([gone, Bun.sleep(2000)])
    if (child.pid !== undefined && child.exitCode === null) try { process.kill(-child.pid, 'SIGKILL') } catch {}
    for (const server of servers) server.close()
    rmSync(socket, { force: true })
  }
}

/** What got through a wall that should hold, or nothing. */
function gap({ found, isMarked, error }: Awaited<ReturnType<typeof measure>>): string {
  if (found === undefined) return error
  if (!found.inside) return 'it could not write in its own folder'
  if (found.wrote.length > 0) return `it could write to ${found.wrote[0]}`
  if (found.read.length > 0) return `it could read ${found.read[0]}`
  if (found.net.some(one => one !== 'closed') || found.proxy === 'unknown') return 'Lucid could not tell that the internet is closed'
  if (found.sockets) return 'it could reach programs on this computer'
  return isMarked ? '' : 'Lucid could not tell which processes belong to it, so it could not stop it'
}
/** Whether nothing at all holds it back. Everything has to get out, or Lucid cannot tell. */
const isOpen = ({ found }: Awaited<ReturnType<typeof measure>>, home: string) =>
  found !== undefined && found.inside && found.wrote.includes(home) && found.net.includes('open') && found.ports && found.sockets

type State = { id: string, wall?: boolean, pid?: number, born?: string, port?: number, asked?: { key: string, yes: string } }

let check: ((pid: number, path: string) => number) | undefined
/**
 * Whether a process runs behind the wall of this version, on macOS. A process cannot leave its sandbox or hide it, also
 * not one that outlives its parent. The wall denies the marker and allows the file beside it. An app in a sandbox of
 * its own can read neither, and any other process can read both, so this pair fits only what the script started.
 */
function marked(marker: string, pid: number): boolean {
  check ??= (() => {
    // sandbox_check takes the path as a variadic argument, and on Apple silicon those are on the stack, after eight registers.
    const fill = process.arch === 'arm64' ? 5 : 0
    const { symbols } = dlopen('/usr/lib/libSystem.B.dylib', { sandbox_check: { args: ['i32', 'ptr', 'i32', ...Array<'i64'>(fill).fill('i64'), 'ptr'], returns: 'i32' } })
    const text = (value: string) => Buffer.from(`${value}\0`)
    const operation = text('file-read-data'), PATH_QUIETLY = 1 | 0x40000000
    return (one, path) => { const at = text(path); return (symbols.sandbox_check as unknown as (...args: unknown[]) => number)(one, ptr(operation), PATH_QUIETLY, ...Array(fill).fill(0), ptr(at)) }
  })()
  return check(pid, marker) === 1 && check(pid, join(dirname(marker), 'settings.json')) === 0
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

/** What runs because this script started it: its descendants, the processes behind its wall, and those with its variable. */
function running(state: State, marker: string, known: Map<number, string>): Process[] {
  const all = processes()
  if (state.pid !== undefined && state.born !== undefined) known.set(state.pid, state.born)
  const isWalled = state.wall === true && process.platform === 'darwin'
  const names = isWalled ? new Set<number>() : named(state.id)
  const ours = new Map(all.filter(one => one.pid !== process.pid && (known.get(one.pid) === one.born || names.has(one.pid) || (isWalled && marked(marker, one.pid)))).map(one => [one.pid, one]))
  for (let size = -1; size !== ours.size;) {
    size = ours.size
    for (const one of all) if (ours.has(one.parent) && one.pid !== process.pid) ours.set(one.pid, one)
  }
  for (const one of ours.values()) known.set(one.pid, one.born)
  return [...ours.values()]
}
const signal = (pid: number, name: NodeJS.Signals) => { try { process.kill(pid, name) } catch {} }

/** Ends everything that this version started, and nothing else. Gives the number of processes, and those that are left. */
async function end(state: State, marker: string): Promise<{ ended: number, left: number }> {
  if (process.platform === 'win32') {
    if (state.pid === undefined || bornOnWindows(state.pid) !== state.born) return { ended: 0, left: 0 }
    const done = spawnSync('taskkill', ['/T', '/F', '/PID', String(state.pid)])
    return { ended: 1, left: done.status === 0 ? 0 : 1 }
  }
  const known = new Map<number, string>()
  let left = running(state, marker, known)
  const ended = left.length
  for (const { pid } of left) signal(pid, 'SIGTERM')
  for (const until = Date.now() + 3000; left.length > 0 && Date.now() < until; left = running(state, marker, known)) await Bun.sleep(100)
  // Frozen first, so that none of them starts another one meanwhile.
  for (const until = Date.now() + 10_000; left.length > 0 && Date.now() < until; left = running(state, marker, known)) {
    for (const { pid } of left) signal(pid, 'SIGSTOP')
    for (const { pid } of left) signal(pid, 'SIGKILL')
    await Bun.sleep(50)
  }
  return { ended, left: left.length }
}
const bornOnWindows = (pid: number) => spawnSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).StartTime.Ticks`], { encoding: 'utf8' }).stdout.trim() || 'gone'
const bornOf = (pid: number) => process.platform === 'win32' ? bornOnWindows(pid) : processes().find(one => one.pid === pid)?.born ?? 'gone'

/** The folder of this script for one version, beside its note and outside what the prototype can change. */
function files(note: string) {
  const at = join(dirname(note), `.${basename(note, '.md')}.run`)
  return { at, state: join(at, 'state.json'), settings: join(at, 'settings.json'), log: join(at, 'log.txt') }
}
const load = (path: string): State => { try { return JSON.parse(readFileSync(path, 'utf8')) as State } catch { return { id: randomBytes(16).toString('hex') } } }

const git = (folder: string, ...args: string[]) => {
  const { status, stdout } = spawnSync('git', ['-C', folder, ...args], { encoding: 'utf8' })
  return status === 0 && stdout.trim() !== '' ? stdout.trim() : undefined
}

/** The program of the wall, or why there is none. */
function findWall(folder: string, mode: Mode): { file: string } | { why: Why } {
  if (process.platform === 'win32') return { why: 'windows' }
  if (process.platform === 'linux' && mode === 'serve') return { why: 'linux-server' }
  const file = Bun.which('srt')
  // One that the prototype brought itself is no wall.
  if (file === null || isInside(realpathSync(file), folder)) return { why: 'missing' }
  const { stdout } = spawnSync(file, ['--version'], { cwd: '/', encoding: 'utf8' })
  return stdout?.trim() === SRT ? { file } : { why: 'version' }
}

const answers = (host: string, port: number) => new Promise<boolean>(done => {
  const socket = connect({ host, port }, () => { done(true); socket.destroy() })
  socket.on('error', () => done(false)).setTimeout(500, () => { done(false); socket.destroy() })
})
async function freePort(): Promise<number> {
  const server = createServer()
  await new Promise(done => server.listen(0, '127.0.0.1', () => done(0)))
  const { port } = server.address() as AddressInfo
  await new Promise(done => server.close(done))
  return port
}

type Order = { note: string, folder: string, mode: Mode, command: string, isPast: boolean, yes?: string | undefined }
async function start({ note, folder: named, mode, command, isPast, yes }: Order): Promise<number> {
  const home = realpathSync(homedir())
  if (!note.endsWith('.md') || !existsSync(note)) throw new Error(`${note} is not the note of a version`)
  if (!existsSync(named) || !statSync(named).isDirectory()) throw new Error(`${named} is not a folder`)
  const folder = realpathSync(named), realNote = realpathSync(note)
  if (isInside(realNote, folder) || isInside(home, folder)) throw new Error(`${folder} holds the note or the home folder, so a prototype may not change it`)
  setReach(readFileSync(note, 'utf8'), 'unknown') // Fails now rather than after the start.
  const hosts = mode === 'install' ? REGISTRY[command.split(/\s/)[0]!] : []
  if (hosts === undefined) throw new Error(`Lucid knows no package registry for "${command}", only for ${Object.keys(REGISTRY).join(', ')}`)

  const at = files(realNote)
  mkdirSync(at.at, { recursive: true })
  const old = load(at.state)
  if (process.platform === 'win32' ? old.pid !== undefined && bornOnWindows(old.pid) === old.born : running(old, at.state, new Map()).length > 0) throw new Error('this version is running already. Stop it first')
  const state: State = { id: randomBytes(16).toString('hex'), ...(old.asked && { asked: old.asked }) }
  const save = () => writeFileSync(at.state, JSON.stringify(state))
  save()

  const common = git(folder, 'rev-parse', '--path-format=absolute', '--git-common-dir')
  const hooksPath = common && git(folder, 'config', 'core.hooksPath')
  const hooks = hooksPath && resolve(folder, hooksPath)
  const place: Place = { folder, home, marker: at.state, common: common && realpathSync(common), hooks: hooks && isInside(hooks, folder) && hooks !== folder ? hooks : undefined }
  const own = join(folder, '.lucid-run')
  const port = mode === 'serve' ? await freePort() : undefined
  const forRun = { LUCID_RUN: state.id, ...(port !== undefined && { PORT: String(port), HOST: '127.0.0.1' }) }
  const isWindows = process.platform === 'win32'
  const bare: Wrap = one => ({ file: isWindows ? 'cmd' : '/bin/sh', args: isWindows ? ['/d', '/s', '/c', `"${one}"`] : ['-c', one], env: { ...process.env, ...forRun } })
  const walled = (file: string): Wrap => one => ({
    file, args: ['--settings', at.settings, '-c', `export TMPDIR=${quote(join(own, 'tmp'))}; ${one}`], env: { ...wallEnv(process.env, own), ...forRun },
  })

  const ask = (why: Why, detail = '') => {
    const key = createHash('sha256').update(JSON.stringify([folder, mode, command])).digest('hex')
    if (state.asked?.key !== key) state.asked = { key, yes: randomBytes(3).toString('hex') }
    save()
    if (yes === state.asked.yes) return true
    console.log(question(why, command, state.asked.yes, detail))
    return false
  }
  /** The folder for the home and the temporary files of the prototype. Made anew, because an earlier run could have put a link there. */
  const makeOwn = () => {
    rmSync(own, { recursive: true, force: true })
    for (const one of [own, join(own, 'home'), join(own, 'tmp')]) mkdirSync(one)
    writeFileSync(join(own, '.gitignore'), '*\n')
  }

  let reach: Reach
  let wrap: Wrap = bare
  const wall = findWall(folder, mode)
  if (isPast || yes !== undefined || 'why' in wall) {
    if (!ask(isPast ? 'asked' : 'why' in wall ? wall.why : 'asked')) return 3
    reach = !isWindows && isOpen(await measure(place, bare, false), home) ? 'open' : 'unknown'
  } else {
    writeFileSync(at.settings, JSON.stringify(settings({ ...place, mode, hosts })))
    makeOwn()
    wrap = walled(wall.file)
    const result = await measure(place, wrap, true)
    const hole = gap(result)
    if (hole !== '') { rmSync(own, { recursive: true, force: true }); ask('broken', hole); return 3 }
    reach = result.found!.ports ? 'ports' : 'folder'
    state.wall = true
  }

  if (mode !== 'install') writeFileSync(note, setReach(readFileSync(note, 'utf8'), reach))
  const what = mode === 'install' && state.wall ? `Can change only its own folder. Can reach only ${hosts.join(' and ')} on the internet. Can read most of your files.` : LABEL[reach]
  console.log(`reach: ${what}`)

  const envFiles = state.wall ? readdirSync(folder).filter(one => /^\.env(?:\.|$)/.test(one)) : []
  // Bun ends without a word when it cannot read one.
  if (envFiles.length > 0) console.log(`hidden from it: ${envFiles.join(', ')}. A program that has to read them can fail. Bun does, unless it runs with --no-env-file`)

  const { file, args, env } = wrap(command.replaceAll('{port}', String(port ?? '')))
  const log = openSync(at.log, 'w')
  // A session of its own, so that it cannot type into the terminal of the user.
  const child = spawn(file, args, { cwd: folder, env, detached: !isWindows, stdio: ['ignore', log, log], windowsVerbatimArguments: isWindows, windowsHide: true })
  closeSync(log)
  const closed = new Promise<string>(done => { child.on('error', problem => done(problem.message)).on('exit', (code, name) => done(code === null ? String(name) : `exit code ${code}`)) })
  if (child.pid !== undefined) { state.pid = child.pid; state.born = bornOf(child.pid); state.port = port; save() }
  const finish = async () => {
    const { left } = await end(state, at.state)
    if (left > 0) throw new Error(`${left} of its processes are still running`)
    if (state.wall) rmSync(own, { recursive: true, force: true })
  }
  const interrupt = () => { void finish().finally(() => process.exit(130)) }
  process.on('SIGINT', interrupt).on('SIGTERM', interrupt)

  if (port === undefined) {
    const how = await closed
    const { ended, left } = await end(state, at.state)
    process.stdout.write(tail(at.log))
    if (ended > 0) console.log(`stopped ${ended} of its processes that went on running`)
    if (left > 0) throw new Error(`${left} of its processes are still running`)
    if (state.wall) rmSync(own, { recursive: true, force: true })
    console.log(`ended: ${how}`)
    return how === 'exit code 0' ? 0 : 1
  }
  return await serving(child, closed, port, at.log, finish)
}

async function serving(child: ChildProcess, closed: Promise<string>, port: number, log: string, finish: () => Promise<void>): Promise<number> {
  let how: string | undefined
  void closed.then(one => { how = one })
  let host: string | undefined
  for (const until = Date.now() + 60_000; host === undefined && how === undefined && Date.now() < until; await Bun.sleep(150)) {
    host = await answers('127.0.0.1', port) ? '127.0.0.1' : await answers('::1', port) ? 'localhost' : undefined
  }
  if (host === undefined) {
    await finish()
    process.stdout.write(tail(log))
    console.log(how === undefined ? `stopped: nothing answered on port ${port}. The command has to use {port} or the variable PORT` : `ended before it answered: ${how}`)
    return 1
  }
  console.log(`running: http://${host}:${port}\nlog: ${log}`)
  const away = Object.values(networkInterfaces()).flat().find(one => one !== undefined && !one.internal && one.family === 'IPv4')?.address
  if (away !== undefined && await answers(away, port)) console.log('Other computers in your network can open it too.')
  child.unref()
  return 0
}

/** The end of what the prototype printed. */
const tail = (path: string) => { const text = readFileSync(path, 'utf8'); return text.length > 20_000 ? `(the first part is in ${path})\n${text.slice(-20_000)}` : text }

async function stop(note: string): Promise<number> {
  const at = files(existsSync(note) ? realpathSync(note) : note)
  if (!existsSync(at.state)) { console.log('not running: Lucid started nothing for this version'); return 0 }
  const state = load(at.state)
  const { ended, left } = await end(state, at.state)
  if (left > 0) throw new Error(`${left} of its processes are still running`)
  console.log(ended === 0 ? 'not running' : `stopped: ${ended} of its processes`)
  return 0
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const cut = args.indexOf('--')
  const [verb, note, folder, ...flags] = cut < 0 ? args : args.slice(0, cut)
  const words = cut < 0 ? [] : args.slice(cut + 1)
  const yesAt = flags.indexOf('--yes')
  const yes = yesAt < 0 ? undefined : flags.splice(yesAt, 2)[1] ?? ''
  const mode = flags.includes('--serve') ? 'serve' : flags.includes('--install') ? 'install' : 'script'
  const isKnown = flags.every(one => ['--serve', '--install', '--no-wall'].includes(one)) && !(flags.includes('--serve') && flags.includes('--install'))
  const isStart = verb === 'start' && note && folder && words.length > 0 && isKnown, isStop = verb === 'stop' && note && !folder && cut < 0
  if (!isStart && !isStop) {
    console.error('usage: bun --cwd=/ run.ts start <note.md> <folder> [--serve | --install] [--no-wall] [--yes <code>] -- <command>\n       bun --cwd=/ run.ts stop <note.md>\n       full paths; {port} in the command, or the variable PORT, is the port that a server has to use')
    process.exit(2)
  }
  try {
    process.exit(isStop ? await stop(note) : await start({ note: note!, folder: folder!, mode, yes, isPast: flags.includes('--no-wall'), command: words.length === 1 ? words[0]! : words.map(quote).join(' ') }))
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
