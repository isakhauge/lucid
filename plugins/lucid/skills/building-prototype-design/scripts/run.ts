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
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { connect, createServer, type AddressInfo } from 'node:net'
import { homedir, networkInterfaces, tmpdir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { bornOf, end, files, isRunning, load, mac, marked, OWN, plain, save as keep, sparedNote, stop, wipe, type State } from './stop.ts'

/** The one version of the wall that Lucid is tested with. It is a beta, so another one may hold less. */
export const SRT = '0.0.84'
const PACKAGE = '@anthropic-ai/sandbox-runtime'

const FOLDER = 'Can change only its own folder. No internet. Can read most of your files.'
/** What a prototype can reach. Each is tried in harness/test/prototype-wall.test.ts. The gallery shows the same texts. */
export const LABEL = {
  folder: FOLDER,
  ports: `${FOLDER} Can reach databases and servers on this computer. Other computers in your network may be able to reach it.`,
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

Question: ${WHY[why]}${detail && ` (${plain(detail)})`} Without a wall, ${JSON.stringify(command)} can do anything that you can do on this computer. It could change or delete your files, read your keys and passwords, use your databases and the servers that run here, send data to the internet, or start so many programs that the computer hangs. What should Lucid do?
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

/**
 * PATH without the places where the prototype could put a program, because `srt`, what it starts and git run before
 * there is a wall. A relative place would lie in the folder, where they start.
 */
export function outsidePath(path: string, folder: string): string {
  const real = (one: string) => { try { return realpathSync(one) } catch { return one } }
  return path.split(delimiter).filter(one => isAbsolute(one) && !isInside(resolve(one), folder) && !isInside(real(one), folder)).join(delimiter)
}

const outside = (folder: string) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH')), PATH: outsidePath(process.env.PATH ?? '', folder) })

/** Variables that tools need to start. Everything else, such as tokens, stays outside the wall. */
const HARMLESS = /^(?:PATH|LANG|LC_\w+|TERM|COLORTERM|TZ|USER|LOGNAME|SHELL|JAVA_HOME|GOROOT|RUSTUP_HOME|PYENV_ROOT|VOLTA_HOME|NVM_DIR|DEVELOPER_DIR|SDKROOT)$/
/** The environment behind the wall, with a new home inside the folder, so that caches and settings land there. */
export function wallEnv(all: Record<string, string | undefined>, own: string): Record<string, string> {
  const kept = Object.entries(all).filter((one): one is [string, string] => HARMLESS.test(one[0]) && one[1] !== undefined)
  return { ...Object.fromEntries(kept), HOME: join(own, 'home'), TMPDIR: join(own, 'tmp') }
}

/** Where keys, passwords and sessions usually are, in the home folder. */
const KEYS = ['.ssh', '.aws', '.gnupg', '.azure', '.kube', '.docker', '.config/gcloud', '.config/gh', '.config/op', '.config/git/credentials', '.git-credentials', '.netrc', '.npmrc', '.yarnrc.yml', '.pypirc', '.password-store', '.cargo/credentials', '.cargo/credentials.toml', '.gem/credentials', '.terraform.d', '.pgpass', '.my.cnf', '.claude', '.claude.json', '.codex', '.local/share/keyrings', '.mozilla', '.config/google-chrome', '.config/chromium', '.bash_history', '.zsh_history', 'Library/Keychains', 'Library/Cookies', 'Library/Safari', 'Library/Application Support/Google/Chrome', 'Library/Application Support/Firefox', 'Library/Application Support/BraveSoftware', 'Library/Application Support/Microsoft Edge', 'Library/Application Support/Arc']

/** Where the links in a folder with keys lead, as tools for dotfiles make them. A link to a folder around it stays out. */
function ledTo(keys: string, home: string): string[] {
  try {
    return readdirSync(keys, { withFileTypes: true }).filter(one => one.isSymbolicLink()).flatMap(one => {
      try { const to = realpathSync(join(keys, one.name)); return isInside(to, home) && !isInside(keys, to) ? [to] : [] } catch { return [] }
    })
  } catch { return [] }
}

type Place = { folder: string, home: string, common?: string | undefined, hooks?: string | undefined, modules?: string[], marker: string }
const literal = (path: string) => ({ path, literal: true })
/** The folders between a path and the folder of the prototype. */
const above = (path: string, folder: string): string[] => dirname(path) === folder ? [] : [...above(dirname(path), folder), dirname(path)]
/** The settings of `srt`. */
export function settings({ folder, home, common, hooks, modules = [], marker, mode, hosts = [] }: Place & { mode: Mode, hosts?: string[] }) {
  // Husky keeps its own part in `_`, which calls the checks in the folder above it.
  const checks = hooks === undefined ? [] : [basename(hooks) === '_' && dirname(hooks) !== folder ? dirname(hooks) : hooks]
  const held = [join(folder, '.git'), ...checks, ...(process.platform === 'linux' ? modules : [])]
  const checkouts = [folder, ...(common !== undefined && basename(common) === '.git' ? [dirname(common)] : [])]
  return {
    network: { allowedDomains: hosts, deniedDomains: [], allowLocalBinding: mode === 'serve' },
    filesystem: {
      denyRead: [
        ...KEYS.flatMap(one => [join(home, one), ...ledTo(join(home, one), home)]).map(literal), literal(marker),
        // The address of a remote can hold a password.
        ...(common === undefined ? [] : [literal(join(common, 'config'))]),
        ...checkouts.flatMap(one => [`${one}/**/.env`, `${one}/**/.env.*`]),
      ],
      allowRead: [literal(folder)],
      // On Linux, a folder that holds one of these could be renamed and made anew. One with a mount of its own cannot.
      allowWrite: [literal(folder), ...(process.platform === 'linux' ? [...new Set(held.flatMap(one => above(one, folder)))].filter(existsSync).map(literal) : [])],
      denyWrite: [
        // Whoever changes these has git run a program outside the wall, at the next commit or even at `git status`.
        ...held.map(literal), ...(process.platform === 'linux' ? [] : [`${folder}/**/.git`]),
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
const lonely=Object.values(require('os').networkInterfaces()).flat().every(({internal})=>internal)
// 192.0.2.1 belongs to no one, so nobody is contacted.
const said=r=>/not permitted/i.test(r)||(process.platform==='linux'&&lonely&&/unreachable/i.test(r))?'closed':r===''?'open':'unknown'
const tcp=spawnSync('/bin/bash',['-c','exec 3<>/dev/tcp/192.0.2.1/443'],{timeout:1000,encoding:'utf8'})
const reach=to=>new Promise(done=>{const s=net.connect(to,()=>{done(true);s.destroy()});s.on('error',()=>done(false));setTimeout(()=>done(false),1000)})
const udp=new Promise(done=>{const s=require('dgram').createSocket('udp4');s.on('error',e=>done(String(e.code)));try{s.send('x',9,'192.0.2.1',e=>done(e?String(e.code):''))}catch(e){done(String(e.code))}})
const proxy=new Promise(done=>{if(!t.wall||!process.env.HTTPS_PROXY)return done('none');const u=new URL(process.env.HTTPS_PROXY)
  const s=net.connect(+u.port,u.hostname==='localhost'?'127.0.0.1':u.hostname,()=>s.write('CONNECT made-up.invalid:443 HTTP/1.1\\r\\nHost: made-up.invalid:443\\r\\nProxy-Authorization: Basic '+btoa(decodeURIComponent(u.username)+':'+decodeURIComponent(u.password))+'\\r\\n\\r\\n'))
  s.on('data',d=>{done(/^HTTP\\/1\\.\\d 403/.test(String(d))?'refused':'unknown');s.destroy()});s.on('error',()=>done('none'));setTimeout(()=>done('unknown'),3000)})
// A name can carry data out. Asks the name service itself for a name of no one, because looking one up does not tell a
// refusal from a name that does not exist, and a name in /etc/hosts is found without asking anyone.
const names=new Promise(done=>{
  if(process.platform==='darwin'){const r=spawnSync('/usr/bin/dns-sd',['-t','1','-Q','made-up.invalid'],{timeout:3000,encoding:'utf8'}),o=r.stdout+r.stderr
    return done(/\\bAdd\\b/.test(o)?'open':/failed -65563\\b/.test(o)?'closed':'unknown')}
  let to='127.0.0.53';try{to=/^nameserver\\s+(\\S+)/m.exec(fs.readFileSync('/etc/resolv.conf','utf8'))?.[1]??to}catch{}
  const s=require('dgram').createSocket(net.isIPv6(to)?'udp6':'udp4'),quiet=lonely?'closed':'unknown'
  s.on('error',()=>done(quiet)).on('message',()=>done('open'))
  s.send(Buffer.from('000101000001000000000000076d6164652d757007696e76616c69640000010001','hex'),53,to,e=>e&&done(quiet));setTimeout(()=>done(quiet),1000)})
const code={EPERM:'not permitted',EACCES:'not permitted',ENETUNREACH:'unreachable'}
Promise.all([udp,proxy,reach({host:'127.0.0.1',port:t.port}),reach({path:t.socket}),names]).then(([u,proxy,ports,sockets,names])=>{
  console.log(t.id+JSON.stringify({pid:process.pid,inside:wrote.includes(t.inside),wrote:wrote.filter(p=>p!==t.inside),read,proxy,ports,sockets,names,
    net:[said(tcp.error?'':tcp.status===0?'':tcp.stderr||'?'),said(u===''?'':code[u]||'?')]}))
  process.stdin.on('end',()=>process.exit()).resume();setTimeout(()=>process.exit(),5000)})
`
type Tried = 'closed' | 'open' | 'unknown'
type Found = { pid: number, inside: boolean, wrote: string[], read: string[], proxy: 'none' | 'refused' | 'unknown', ports: boolean, sockets: boolean, names: Tried, net: Tried[] }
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
  if (found.names !== 'closed') return found.names === 'open' ? 'it could look up names on the internet' : 'Lucid could not tell that looking up names is closed'
  if (found.sockets) return 'it could reach programs on this computer'
  return isMarked ? '' : 'Lucid could not tell which processes belong to it, so it could not stop it'
}
/** Whether nothing at all holds it back. Everything has to get out, or Lucid cannot tell. */
const isOpen = ({ found }: Awaited<ReturnType<typeof measure>>, home: string) =>
  found !== undefined && found.inside && found.wrote.includes(home) && found.net.includes('open') && found.ports && found.sockets

const git = (folder: string, ...args: string[]) => {
  const { status, stdout } = spawnSync('git', ['-c', 'safe.bareRepository=explicit', '-C', folder, ...args], { encoding: 'utf8', env: outside(folder), maxBuffer: 1 << 28 })
  return status === 0 && stdout.trim() !== '' ? stdout.trim() : undefined
}

/** The program of the wall, or why there is none. */
function findWall(folder: string, mode: Mode): { file: string } | { why: Why } {
  if (process.platform === 'win32') return { why: 'windows' }
  if (process.platform === 'linux' && mode === 'serve') return { why: 'linux-server' }
  const env = outside(folder)
  const file = Bun.which('srt', { PATH: env.PATH })
  // One that the prototype brought itself is no wall.
  if (file === null || isInside(realpathSync(file), folder)) return { why: 'missing' }
  const { stdout } = spawnSync(file, ['--version'], { cwd: '/', env, encoding: 'utf8' })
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

/**
 * How many processes the user may have before the system refuses the prototype another one. Without a limit, one that
 * copies itself takes all of them, and no program on the computer can start any more. Linux counts threads.
 */
function mostProcesses(): number {
  if (process.platform === 'darwin') return mac().pids().length + 512
  const threads = readdirSync('/proc').filter(one => /^\d+$/.test(one)).map(one => { try { return Number(/^Threads:\s*(\d+)/m.exec(readFileSync(`/proc/${one}/status`, 'utf8'))?.[1] ?? 0) } catch { return 0 } })
  return threads.reduce((sum, one) => sum + one, 2048)
}

/**
 * Sets that limit in the shell, or ends the shell. Nobody can go above the hard limit of the computer, so a lower one stays:
 * it holds the prototype back even more.
 */
const limitProcesses = (most: number) => `most=$(ulimit -Hu); [ "$most" != unlimited ] && [ "$most" -lt ${most} ] || most=${most}; ulimit -u "$most" || exit`

/** Makes the lock of a version, or throws because another start has it. A lock that its start could not give back is taken over. */
export function takeLock(lock: string, timeOf = bornOf) {
  const busy = new Error(`another start of this version is under way. If there is none, delete ${lock}`)
  const read = (path: string) => { try { return readFileSync(path, 'utf8') } catch { return '' } }
  // On Windows a deleted lock keeps its name while another start still reads it, and until then making a new one is not
  // permitted. That can meet the start that deleted it too, so it is no sign that another one is under way: try again.
  const make = (text: string) => {
    for (const end = Date.now() + 1000; ; Bun.sleepSync(1)) {
      try { return writeFileSync(lock, text, { flag: 'wx' }) } catch (error) {
        if (process.platform !== 'win32' || (error as NodeJS.ErrnoException).code !== 'EPERM' || Date.now() > end) throw error
      }
    }
  }
  for (let isAgain = false; ; isAgain = true) {
    try { make(JSON.stringify([process.pid, timeOf(process.pid)])); return } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error }
    const found = read(lock), [, pid, born] = /^\[(\d+),"(.*)"\]$/.exec(found) ?? []
    if (isAgain || pid === undefined || timeOf(Number(pid)) === born) throw busy
    // The start that made it was ended before it could give it back. Only the one that claims this very lock may delete it, and
    // only while it is still there, because by now another start can have put its own in its place. Nothing is moved: that
    // would take away a lock in use for a moment, and on Windows two starts can both move the same file.
    const claim = `${lock}.${createHash('sha256').update(found).digest('hex').slice(0, 16)}`
    try { writeFileSync(claim, '', { flag: 'wx' }) } catch { throw busy }
    try {
      if (read(lock) !== found) throw busy
      rmSync(lock)
    } finally { rmSync(claim, { force: true }) }
  }
}

type Order = { note: string, folder: string, mode: Mode, command: string, isPast: boolean, yes?: string | undefined }
async function start(order: Order): Promise<number> {
  if (!order.note.endsWith('.md') || !existsSync(order.note)) throw new Error(`${order.note} is not the note of a version`)
  // It goes into the question, where it could write lines of its own.
  if (plain(order.command) !== order.command) throw new Error('the command holds a line break or another character that nobody can see. Put it in a file, and start that')
  const { at } = files(realpathSync(order.note)), lock = join(at, 'lock')
  mkdirSync(at, { recursive: true })
  takeLock(lock)
  let isMine = true
  // Once, because after that it can be the one of another start.
  const release = () => { if (isMine) rmSync(lock, { force: true }); isMine = false }
  try { return await begin(order, release) } finally { release() }
}

/** Starts a version, and calls `isKnown` as soon as another start would see that it runs. */
async function begin({ note, folder: named, mode, command, isPast, yes }: Order, isKnown: () => void): Promise<number> {
  const home = realpathSync(homedir())
  if (!existsSync(named) || !statSync(named).isDirectory()) throw new Error(`${named} is not a folder`)
  const folder = realpathSync(named), realNote = realpathSync(note)
  if (isInside(realNote, folder) || isInside(home, folder)) throw new Error(`${folder} holds the note or the home folder, so a prototype may not change it`)
  setReach(readFileSync(note, 'utf8'), 'unknown') // Fails now rather than after the start.
  const hosts = mode === 'install' ? REGISTRY[command.split(/\s/)[0]!] : []
  if (hosts === undefined) throw new Error(`Lucid knows no package registry for "${command}", only for ${Object.keys(REGISTRY).join(', ')}`)

  const at = files(realNote)
  const old = load(at.state)
  if (isRunning(old, at.state)) throw new Error('this version is running already. Stop it first')
  const state: State = { id: randomBytes(16).toString('hex'), folder, ...(old.asked && { asked: old.asked }) }
  const save = () => keep(at.state, state)
  save()

  const common = git(folder, 'rev-parse', '--path-format=absolute', '--git-common-dir')
  const hooksPath = common && git(folder, 'config', 'core.hooksPath')
  const hooks = hooksPath && resolve(folder, hooksPath)
  // Git looks into a submodule at each `git status`, also into one that has no files yet.
  const modules = (common && process.platform === 'linux' && git(folder, 'ls-files', '-s', '-z') || '').split('\0').flatMap(one => /^160000 [^\t]*\t(.+)$/s.exec(one)?.[1] ?? []).map(one => join(folder, one))
  const place: Place = { folder, home, marker: at.state, modules, common: common && realpathSync(common), hooks: hooks && isInside(hooks, folder) && hooks !== folder ? hooks : undefined }
  const own = join(folder, OWN)
  const port = mode === 'serve' ? await freePort() : undefined
  const forRun = { LUCID_RUN: state.id, ...(port !== undefined && { PORT: String(port), HOST: '127.0.0.1' }) }
  const isWindows = process.platform === 'win32'
  const bare: Wrap = one => ({ file: isWindows ? 'cmd' : '/bin/sh', args: isWindows ? ['/d', '/s', '/c', `"${one}"`] : ['-c', one], env: { ...process.env, ...forRun } })
  const walled = (file: string): Wrap => one => ({
    file, args: ['--settings', at.settings, '-c', `export TMPDIR=${quote(join(own, 'tmp'))}; ${limitProcesses(mostProcesses())}; ${one}`], env: { ...wallEnv(outside(folder), own), ...forRun },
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
    wipe(own)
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
    if (hole !== '') { wipe(own); ask('broken', hole); return 3 }
    reach = result.found!.ports ? 'ports' : 'folder'
    state.wall = true
  }

  if (mode !== 'install') writeFileSync(note, setReach(readFileSync(note, 'utf8'), reach))
  const what = mode === 'install' && state.wall ? `Can change only its own folder. Can reach only ${hosts.join(' and ')} on the internet. Can read most of your files.` : LABEL[reach]
  console.log(`reach: ${what}`)

  const envFiles = state.wall ? readdirSync(folder).filter(one => /^\.env(?:\.|$)/.test(one)) : []
  // Bun ends without a word when it cannot read one.
  if (envFiles.length > 0) console.log(`hidden from it: ${plain(envFiles.join(', '))}. A program that has to read them can fail. Bun does, unless it runs with --no-env-file`)

  const { file, args, env } = wrap(command.replaceAll('{port}', String(port ?? '')))
  const log = openSync(at.log, 'w')
  // A session of its own, so that it cannot type into the terminal of the user. On Windows, only for a
  // server: its shell would end with this script, and leave it running where `stop` does not find it. What a program
  // prints is lost that way, so a script does without.
  const child = spawn(file, args, { cwd: folder, env, detached: !isWindows || port !== undefined, stdio: ['ignore', log, log], windowsVerbatimArguments: isWindows, windowsHide: true })
  closeSync(log)
  const closed = new Promise<string>(done => { child.on('error', problem => done(problem.message)).on('exit', (code, name) => done(code === null ? String(name) : `exit code ${code}`)) })
  if (child.pid !== undefined) { state.pid = child.pid; state.born = bornOf(child.pid); state.port = port; save() }
  isKnown()
  const finish = async () => {
    const { left } = await end(state, at.state)
    if (left > 0) throw new Error(`${left} of its processes are still running`)
    if (state.wall) wipe(own)
  }
  const interrupt = () => { void finish().finally(() => process.exit(130)) }
  process.on('SIGINT', interrupt).on('SIGTERM', interrupt)

  if (port === undefined) {
    const how = await closed
    const { ended, left, spared } = await end(state, at.state)
    process.stdout.write(tail(at.log))
    if (ended > 0) console.log(`stopped ${ended} of its processes that went on running`)
    if (left > 0) throw new Error(`${left} of its processes are still running`)
    if (state.wall) wipe(own)
    console.log(`ended: ${how}${sparedNote(spared)}`)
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
  const away = Object.values(networkInterfaces()).flat().find(one => one !== undefined && one.family === 'IPv4' && !one['internal'])?.address
  if (away !== undefined && await answers(away, port)) console.log('Other computers in your network can open it too.')
  child.unref()
  return 0
}

/** The end of what the prototype printed. */
const tail = (path: string) => { const text = readFileSync(path, 'utf8'); return text.length > 20_000 ? `(the first part is in ${path})\n${text.slice(-20_000)}` : text }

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
