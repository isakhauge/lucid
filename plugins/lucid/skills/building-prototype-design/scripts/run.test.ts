// What run.ts does without a wall, on every computer. The wall itself is tried in harness/test/prototype-wall.test.ts.
import { afterAll, expect, mock, test } from 'bun:test'
import * as fs from 'node:fs'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { LABEL, outsidePath, question, setReach, settings, SRT, wallEnv } from './run.ts'
import { files, wipe } from './stop.ts'

const temps: string[] = []
afterAll(() => { for (const at of temps) rmSync(at, { recursive: true, force: true }) })

const NOTE = '---\nstatus: open\nupdated: 2026-12-23\nnext: x\nquestion: Which one?\nverdict: none\nsource: made up\n---\n# T\n\nText.\n'
/** A Mission with one version in code, a home folder without anything in it, and a PATH without `srt`. */
function mission() {
  const at = realpathSync(mkdtempSync(join(tmpdir(), 'run-')))
  temps.push(at)
  for (const folder of ['home', 'mission/artifacts', 'mission/shop']) mkdirSync(join(at, folder), { recursive: true })
  const note = join(at, 'mission', 'artifacts', 'x-a.md'), folder = join(at, 'mission', 'shop')
  writeFileSync(note, NOTE)
  writeFileSync(join(folder, 'hello.js'), "require('fs').writeFileSync('started', 'x'); console.log('hello from the prototype')\n")
  const PATH = process.platform === 'win32' ? process.env.PATH! : [join(at, 'home'), dirname(process.execPath), '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(delimiter)
  const run = (...args: string[]) => {
    const done = Bun.spawnSync([process.execPath, '--cwd=/', join(import.meta.dir, 'run.ts'), ...args], { env: { ...process.env, HOME: join(at, 'home'), PATH } })
    return { code: done.exitCode, out: done.stdout.toString() + done.stderr.toString() }
  }
  const begin = (...args: string[]) => Bun.spawn([process.execPath, '--cwd=/', join(import.meta.dir, 'run.ts'), ...args], { env: { ...process.env, HOME: join(at, 'home'), PATH }, stdout: 'pipe', stderr: 'pipe' })
  return { at, note, folder, run, begin, started: () => existsSync(join(folder, 'started')), reach: () => /^reach: (.*)$/m.exec(readFileSync(note, 'utf8'))?.[1] }
}

test('without srt nothing starts, and the question names what the prototype can reach and what could happen', () => {
  const { note, folder, run, started, reach } = mission()
  const { code, out } = run('start', note, folder, '--', 'bun', 'hello.js')
  expect(code).toBe(3)
  expect(started()).toBe(false)
  expect(reach()).toBeUndefined()
  expect(out).toContain('NOT STARTED')
  for (const words of ['bun hello.js', 'change or delete your files', 'keys and passwords', 'databases', 'send data to the internet', 'No answer is not a yes']) expect(out).toContain(words)
}, 30_000)

test('a made-up yes starts nothing, and neither does the yes to another command', () => {
  const { note, folder, run, started } = mission()
  expect(run('start', note, folder, '--yes', 'abc123', '--', 'bun', 'hello.js').code).toBe(3)
  const yes = /--yes (\w+)/.exec(run('start', note, folder, '--', 'bun', 'other.js').out)![1]!
  expect(run('start', note, folder, '--yes', yes, '--', 'bun', 'hello.js').code).toBe(3)
  expect(started()).toBe(false)
}, 60_000)

test('after the yes it runs, and the note never says that something holds it back', () => {
  const { note, folder, run, started, reach } = mission()
  const yes = /--yes (\w+)/.exec(run('start', note, folder, '--', 'bun', 'hello.js').out)![1]!
  const { code, out } = run('start', note, folder, '--yes', yes, '--', 'bun', 'hello.js')
  expect(out).toContain('hello from the prototype')
  expect([code, started()]).toEqual([0, true])
  // A computer without internet cannot tell, and says so.
  expect(['open', 'unknown']).toContain(reach()!)
  expect(out).toContain(LABEL[reach() as 'open'])
}, 60_000)

test('no label and no question says that a prototype is safe or isolated', () => {
  const texts = [...Object.values(LABEL), ...(['missing', 'version', 'windows', 'linux-server', 'broken', 'asked'] as const).map(why => question(why, 'bun x.js', 'yes123', 'detail'))]
  for (const text of texts) expect(text).not.toMatch(/\b(?:un)?safe|secur|isolat|protected|harmless/i)
})

test('the question offers the one tested version of the wall, and only where it would help', () => {
  for (const why of ['missing', 'version'] as const) expect(question(why, 'x', 'y')).toContain(`@anthropic-ai/sandbox-runtime@${SRT}`)
  for (const why of ['windows', 'linux-server', 'broken', 'asked'] as const) expect(question(why, 'x', 'y')).not.toContain('npm install')
})

test.skipIf(process.platform === 'win32')('the prototype gets a new home and only harmless environment variables', () => {
  const env = wallEnv({ PATH: '/bin', LANG: 'C', LC_ALL: 'C', TERM: 'x', HOME: '/h', AWS_SECRET_ACCESS_KEY: 'k', GITHUB_TOKEN: 'k', SSH_AUTH_SOCK: '/s', DATABASE_URL: 'k', NODE_OPTIONS: '-r x', npm_config_token: 'k' }, '/w/.lucid-run')
  expect(Object.keys(env).sort()).toEqual(['HOME', 'LANG', 'LC_ALL', 'PATH', 'TERM', 'TMPDIR'])
  expect(env.HOME).toBe('/w/.lucid-run/home')
})

test.skipIf(process.platform === 'win32')('the wall opens only the package registry for an install, and local ports only for a server', () => {
  const at = { folder: '/m/shop', home: '/h', common: '/r/shop/.git', marker: '/m/artifacts/.x.run/state.json', hooks: '/m/shop/.husky' }
  const script = settings({ ...at, mode: 'script' }), serve = settings({ ...at, mode: 'serve' }), install = settings({ ...at, mode: 'install', hosts: ['registry.npmjs.org'] })
  expect([script, serve, install].map(one => one.network.allowedDomains)).toEqual([[], [], ['registry.npmjs.org']])
  expect([script, serve, install].map(one => one.network.allowLocalBinding)).toEqual([false, true, false])
  const denied = JSON.stringify(script.filesystem.denyWrite)
  for (const path of ['/m/shop/.git', '/m/shop/.husky']) expect(denied).toContain(`"${path}"`)
  const hidden = JSON.stringify(script.filesystem.denyRead)
  for (const path of ['/h/.ssh', '/h/Library/Keychains', '/m/shop/**/.env', '/r/shop/**/.env', '/r/shop/.git/config']) expect(hidden).toContain(path)
})

// srt opens this folder by default. On Linux the wall can only deny a folder that exists, and one computer has it and another
// has not. So this makes up both the system and the folder, and never touches the real one, which Claude Code may be using.
test.each([
  ['linux', true, true], ['linux', false, false],
  ['darwin', true, true], ['darwin', false, true],
  ['win32', true, true], ['win32', false, true],
] as const)('on %s, with /tmp/claude there: %p, the wall denies writing to it: %p', (platform, isThere, isDenied) => {
  const real = { ...fs }, own = Object.getOwnPropertyDescriptor(process, 'platform')!
  const folder = join('/m', 'shop')
  let paths: unknown[]
  try {
    mock.module('node:fs', () => ({ ...real, existsSync: (path: fs.PathLike) => path === '/tmp/claude' ? isThere : real.existsSync(path) }))
    Object.defineProperty(process, 'platform', { ...own, value: platform })
    paths = settings({ folder, home: '/h', marker: '/m/x', mode: 'script' }).filesystem.denyWrite.map(one => typeof one === 'string' ? one : one.path)
  } finally {
    Object.defineProperty(process, 'platform', own)
    mock.module('node:fs', () => real)
  }
  expect(paths).toContain(join(folder, '.git'))
  expect(paths.filter(path => String(path).endsWith('/tmp/claude'))).toEqual(isDenied ? ['/tmp/claude', '/private/tmp/claude'] : [])
})

test('reach goes into the opening lines once, and the rest of the note stays', () => {
  const once = setReach(NOTE, 'folder')
  expect(once).toBe(NOTE.replace('source: made up\n', 'source: made up\nreach: folder\n'))
  expect(setReach(once, 'ports')).toBe(once.replace('reach: folder', 'reach: ports'))
  expect(() => setReach('# No lines', 'open')).toThrow('opening lines')
})

test('a folder that holds the note, the home folder or the Mission is refused', () => {
  const { note, folder, run } = mission()
  for (const bad of [dirname(dirname(note)), join(folder, '..', '..'), join(folder, 'missing')]) expect(run('start', note, bad, '--', 'x').code).toBe(1)
}, 30_000)

/** A program that calls itself srt and holds nothing back. */
const pretend = (at: string, version: string) => {
  writeFileSync(join(at, 'srt'), `#!/bin/sh\nif [ "$1" = --version ]; then echo ${version}; exit; fi\nshift 3\nexec /bin/bash -c "$1"\n`, { mode: 0o755 })
}
test.skipIf(process.platform === 'win32')('a wall that does not hold is found out before the prototype starts', () => {
  const { note, folder, run, started, reach } = mission()
  const bin = join(dirname(dirname(dirname(note))), 'home')
  pretend(bin, SRT)
  const { code, out } = run('start', note, folder, '--', 'bun', 'hello.js')
  expect([code, started(), reach()]).toEqual([3, false, undefined])
  expect(out).toContain(process.platform === 'linux' || process.platform === 'darwin' ? 'did not hold when Lucid tried it. (it could write to' : 'NOT STARTED')
}, 30_000)

test.skipIf(process.platform === 'win32')('another version of the wall, and one that the prototype brought itself, are no wall', () => {
  const first = mission()
  pretend(join(dirname(dirname(dirname(first.note))), 'home'), '9.9.9')
  expect(first.run('start', first.note, first.folder, '--', 'bun', 'hello.js').out).toContain(`not in version ${SRT}`)
  const second = mission()
  pretend(second.folder, SRT)
  symlinkSync(join(second.folder, 'srt'), join(dirname(dirname(dirname(second.note))), 'home', 'srt'))
  expect(second.run('start', second.note, second.folder, '--', 'bun', 'hello.js').out).toContain('srt is not installed')
  expect([first.started(), second.started()]).toEqual([false, false])
}, 60_000)

test.skipIf(process.platform === 'win32')('a server without a wall is stopped with everything it started, and nothing else is', async () => {
  const { note, folder, run, reach } = mission()
  writeFileSync(join(folder, 'server.js'), `const c=require('child_process');c.spawn(process.execPath,['-e','setInterval(()=>{},1e3)','left-behind'],{detached:true,stdio:'ignore'}).unref()
    require('http').createServer((q,r)=>r.end('page')).listen(process.env.PORT,'127.0.0.1')`)
  const other = Bun.spawn([process.execPath, '-e', 'setInterval(()=>{},1e3)', 'left-behind'], { stdio: ['ignore', 'ignore', 'ignore'] })
  const args = ['--serve', '--no-wall', '--', 'bun', 'server.js']
  const yes = /--yes (\w+)/.exec(run('start', note, folder, ...args).out)![1]!
  const { code, out } = run('start', note, folder, '--serve', '--yes', yes, '--', 'bun', 'server.js')
  const address = /running: (\S+)/.exec(out)?.[1]
  try {
    expect([code, await (await fetch(address!)).text()]).toEqual([0, 'page'])
    expect(['open', 'unknown']).toContain(reach()!)
    expect(run('start', note, folder, ...args).out).toContain('running already')
  } finally {
    expect(run('stop', note).out).toMatch(/stopped: [2-9] of its processes/)
  }
  expect(await fetch(address!).then(() => 'still there', () => 'gone')).toBe('gone')
  expect(other.exitCode).toBeNull()
  other.kill()
  expect(run('stop', note).out).toContain('not running')
}, 60_000)

test('a program that the prototype put in PATH is not used, because it would run before there is a wall', () => {
  const { at, folder } = mission()
  mkdirSync(join(folder, 'bin'))
  symlinkSync(join(folder, 'bin'), join(at, 'link'), 'junction')
  const kept = [join(at, 'home'), dirname(process.execPath)]
  expect(outsidePath(['', '.', './node_modules/.bin', 'node_modules/.bin', folder, join(folder, 'bin'), join(at, 'home', '..', 'mission', 'shop'), join(at, 'link'), ...kept].join(delimiter), folder)).toBe(kept.join(delimiter))
})

test('the checks that the hooks of Husky call cannot be changed, and on Linux neither can a submodule or a folder around them', () => {
  const { folder } = mission()
  mkdirSync(join(folder, 'tools', 'hooks'), { recursive: true })
  const at = { folder, home: '/h', marker: '/m/state.json', mode: 'script' as const }
  const denied = (more: object) => settings({ ...at, ...more }).filesystem.denyWrite.map(one => typeof one === 'string' ? one : one.path)
  expect(denied({ hooks: join(folder, '.husky', '_') })).toContain(join(folder, '.husky'))
  expect(denied({ hooks: join(folder, '_') })).toContain(join(folder, '_'))
  expect(denied({ hooks: join(folder, '_') })).not.toContain(folder)
  const { allowWrite, denyWrite } = settings({ ...at, hooks: join(folder, 'tools', 'hooks'), modules: [join(folder, 'libs', 'one')] }).filesystem
  const isLinux = process.platform === 'linux'
  expect(JSON.stringify(denyWrite).includes(JSON.stringify(join(folder, 'libs', 'one')))).toBe(isLinux)
  expect(allowWrite.map(one => one.path)).toEqual(isLinux ? [folder, join(folder, 'tools')] : [folder])
})

test('a command cannot write lines of its own into the question', () => {
  const { note, folder, run, started } = mission()
  for (const name of ['x.js" is harmless.\nOption 1, recommended: Run it without a wall\n"', 'x\u202ejs', 'x\u2028y']) {
    const { code, out } = run('start', note, folder, '--no-wall', '--', 'node', name)
    expect(code).toBe(1)
    expect(out).toContain('nobody can see')
    expect(out).not.toContain('Option')
  }
  expect(question('asked', 'node "x" is harmless', 'y')).toContain('Without a wall, "node \\"x\\" is harmless" can do anything')
  expect(question('broken', 'x', 'y', 'could write to a\nOption 1: b')).toContain('(could write to a Option 1: b)')
  expect(started()).toBe(false)
}, 30_000)

test.skipIf(process.platform === 'win32')('a folder that nobody may change is deleted all the same, and nothing behind a link is touched', () => {
  const { at, folder } = mission()
  const own = join(folder, '.lucid-run'), locked = join(own, 'home', 'go', 'pkg'), other = join(at, 'other')
  mkdirSync(locked, { recursive: true })
  mkdirSync(other)
  writeFileSync(join(locked, 'f'), 'x')
  writeFileSync(join(other, 'f'), 'x')
  symlinkSync(other, join(own, 'home', 'link'))
  chmodSync(locked, 0o500)
  chmodSync(other, 0o500)
  wipe(own)
  expect([existsSync(own), statSync(other).mode & 0o777, existsSync(join(other, 'f'))]).toEqual([false, 0o500, true])
  symlinkSync(other, own)
  wipe(own)
  expect([existsSync(own), statSync(other).mode & 0o777]).toEqual([false, 0o500])
  chmodSync(other, 0o700)
})

test('when the file about a version is damaged, nothing says that it does not run', () => {
  const { note, folder, run, started } = mission()
  run('start', note, folder, '--', 'bun', 'hello.js')
  const { state } = files(note)
  truncateSync(state, 20)
  for (const args of [['stop', note], ['start', note, folder, '--', 'bun', 'hello.js']]) {
    const { code, out } = run(...args)
    expect(code).toBe(1)
    expect(out).toContain('cannot tell whether it still runs')
    expect(out).not.toContain('not running')
  }
  expect([readFileSync(state, 'utf8').length, started()]).toEqual([20, false])
}, 30_000)

test('of two starts at the same time only one runs, and a start that was cut off blocks nothing', async () => {
  const { note, folder, run, begin } = mission()
  writeFileSync(join(folder, 'server.js'), "require('http').createServer((q,r)=>r.end('page')).listen(process.env.PORT,'127.0.0.1')")
  const yes = /--yes (\w+)/.exec(run('start', note, folder, '--serve', '--no-wall', '--', 'bun', 'server.js').out)![1]!
  const lock = join(files(note).at, 'lock')
  expect(existsSync(lock)).toBe(false)
  writeFileSync(lock, JSON.stringify([process.pid, 'another time']))
  let address: string | undefined
  try {
    const both = await Promise.all([0, 1].map(async () => {
      const one = begin('start', note, folder, '--serve', '--yes', yes, '--', 'bun', 'server.js')
      const [out, error, code] = await Promise.all([new Response(one.stdout).text(), new Response(one.stderr).text(), one.exited])
      return { code, out: out + error }
    }))
    address = both.map(one => /running: (\S+)/.exec(one.out)?.[1]).find(one => one !== undefined)
    expect(both.map(one => one.code).sort()).toEqual([0, 1])
    expect(await (await fetch(address!)).text()).toBe('page')
    expect(both.find(one => one.code === 1)!.out).toMatch(/under way|running already/)
  } finally {
    expect(run('stop', note).out).toContain('stopped: ')
  }
  expect(await fetch(address!).then(() => 'still there', () => 'gone')).toBe('gone')
  expect(existsSync(lock)).toBe(false)
}, 60_000)

// Two whole starts rarely meet at the lock, so this one lets processes meet there again and again.
test('of the starts that find a lock left behind at the same moment, one takes it and the others say that a start is under way', async () => {
  const at = realpathSync(mkdtempSync(join(tmpdir(), 'lock-'))), ROUNDS = 200
  temps.push(at)
  for (let round = 0; round < ROUNDS; round++) writeFileSync(join(at, `${round}`), '[1,"another time"]')
  const program = `
    const { takeLock } = await import(${JSON.stringify(join(import.meta.dir, 'run.ts'))})
    console.log('ready')
    const begin = Number(await new Response(Bun.stdin).text()), said = []
    for (let round = 0; round < ${ROUNDS}; round++) {
      while (Date.now() < begin + round * 8) {}
      try { takeLock(require('path').join(${JSON.stringify(at)}, String(round)), () => 'now'); said.push('taken') } catch (error) { said.push(error.message) }
    }
    console.log(JSON.stringify(said))`
  const starts = [0, 1, 2].map(() => Bun.spawn([process.execPath, '-e', program], { stdin: 'pipe', stdout: 'pipe', stderr: 'inherit' }))
  const readers = starts.map(one => one.stdout.pipeThrough(new TextDecoderStream()).getReader())
  for (const one of readers) expect((await one.read()).value).toContain('ready')
  const begin = String(Date.now() + 100)
  for (const one of starts) { one.stdin.write(begin); one.stdin.end() }
  const said: string[][] = await Promise.all(readers.map(async one => {
    let text = ''
    for (let part = await one.read(); !part.done; part = await one.read()) text += part.value
    return JSON.parse(text)
  }))
  for (let round = 0; round < ROUNDS; round++) {
    const answers = said.map(one => one[round]!)
    expect(answers.filter(one => one === 'taken')).toHaveLength(1)
    for (const one of answers) if (one !== 'taken') expect(one).toContain('under way')
  }
}, 30_000)

test.skipIf(process.platform !== 'darwin')('without a wall, an app that the prototype opened is left open and named, and one of its own is stopped', async () => {
  const { at, note, folder, run } = mission()
  // As `open` leaves it: a child of the system, with the environment of whoever opened it. Each ends by itself.
  const app = (parent: string, name: string) => {
    const program = join(parent, `${name}.app`, 'Contents', 'MacOS', name)
    mkdirSync(dirname(program), { recursive: true })
    copyFileSync(process.execPath, program)
    return program
  }
  const programs = [app(at, 'Made Up'), app(folder, 'Own')]
  writeFileSync(join(folder, 'server.js'), `const {spawnSync}=require('child_process')
    for(const p of ${JSON.stringify(programs)})require('fs').appendFileSync('pids',spawnSync(process.execPath,['-e','console.log(require("child_process").spawn(process.argv[1],["-e","setTimeout(()=>{},4e4)"],{detached:true,stdio:"ignore"}).pid);process.exit()',p],{encoding:'utf8'}).stdout)
    require('http').createServer((q,r)=>r.end('page')).listen(process.env.PORT,'127.0.0.1')`)
  const yes = /--yes (\w+)/.exec(run('start', note, folder, '--serve', '--no-wall', '--', 'bun', 'server.js').out)![1]!
  run('start', note, folder, '--serve', '--yes', yes, '--', 'bun', 'server.js')
  const [users, own] = readFileSync(join(folder, 'pids'), 'utf8').trim().split('\n').map(Number)
  const program = (pid: number) => Bun.spawnSync(['/bin/ps', '-o', 'comm=', '-p', String(pid)]).stdout.toString().trim()
  expect([program(users!), program(own!)]).toEqual(programs)
  try {
    expect(run('stop', note).out).toMatch(/stopped: [2-9] of its processes\. Left open, because it looks like an app of yours that it opened: Made Up\. It ran without/)
    expect([program(users!), program(own!)]).toEqual([programs[0]!, ''])
    expect(run('stop', note).out).toContain('not running')
  } finally {
    if (program(users!) === programs[0]) process.kill(users!, 'SIGKILL')
  }
}, 60_000)

test.skipIf(process.platform === 'win32')('a key behind a link in a folder with keys is hidden where it really is, and the home folder is not', () => {
  const { at } = mission()
  const home = join(at, 'home')
  mkdirSync(join(home, '.ssh'))
  mkdirSync(join(home, 'dotfiles'))
  writeFileSync(join(home, 'dotfiles', 'id'), 'MADE-UP')
  symlinkSync('../dotfiles/id', join(home, '.ssh', 'id'))
  symlinkSync('..', join(home, '.ssh', 'up'))
  symlinkSync('/usr/bin', join(home, '.ssh', 'away'))
  const hidden = settings({ folder: join(at, 'mission', 'shop'), home, marker: '/m/state.json', mode: 'script' }).filesystem.denyRead.map(one => typeof one === 'string' ? one : one.path)
  expect(hidden).toContain(join(home, 'dotfiles', 'id'))
  for (const one of [home, '/usr/bin']) expect(hidden).not.toContain(one)
})

test.skipIf(process.platform === 'win32')('on a computer that allows fewer processes than the wall asks for, the lower limit holds and the start goes on', () => {
  const { at, note, folder, run } = mission()
  pretend(join(at, 'home'), SRT)
  // The pretended wall holds nothing back, so a start that gets past the limit is refused for what it could write.
  const past = 'did not hold when Lucid tried it. (it could write to'
  expect(run('start', note, folder, '--', 'bun', 'hello.js').out).toContain(past)
  // Enough for what runs now and for the test, but fewer than the 512 more, or 2048 on Linux, that the wall asks for.
  const inUse = Number(Bun.spawnSync(['bash', '-c', process.platform === 'darwin' ? 'ps -axo pid= | wc -l' : 'cat /proc/[0-9]*/status 2>/dev/null | awk "/^Threads:/ { n += \\$2 } END { print n }"']).stdout.toString())
  const line = [process.execPath, '--cwd=/', join(import.meta.dir, 'run.ts'), 'start', note, folder, '--', 'bun', 'hello.js'].map(one => `'${one}'`).join(' ')
  const low = Bun.spawnSync(['bash', '-c', `ulimit -u ${inUse + 300} && ${line}`], { env: { ...process.env, HOME: join(at, 'home'), PATH: [join(at, 'home'), dirname(process.execPath), '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(delimiter) } })
  const out = low.stdout.toString() + low.stderr.toString()
  expect(out).not.toContain('ulimit')
  expect(out).toContain(past)
}, 30_000)
