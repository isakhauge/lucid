// What run.ts does without a wall, on every computer. The wall itself is tried in harness/test/prototype-wall.test.ts.
import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { LABEL, question, setReach, settings, SRT, wallEnv } from './run.ts'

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
  return { note, folder, run, started: () => existsSync(join(folder, 'started')), reach: () => /^reach: (.*)$/m.exec(readFileSync(note, 'utf8'))?.[1] }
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
  for (const path of ['/m/shop/.git', '/m/shop/.husky', '/tmp/claude']) expect(denied).toContain(`"${path}"`)
  const hidden = JSON.stringify(script.filesystem.denyRead)
  for (const path of ['/h/.ssh', '/h/Library/Keychains', '/m/shop/**/.env', '/r/shop/**/.env', '/r/shop/.git/config']) expect(hidden).toContain(path)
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
