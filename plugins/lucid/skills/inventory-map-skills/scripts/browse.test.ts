import { afterAll, expect, test } from 'bun:test'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { doc, open, PLUGIN, portFileOf, serve } from './browse.ts'
import { escape, h, Hero, landing } from './pages.tsx'
import { search } from './search.ts'
import { named, situations, suite } from './suite.ts'

const temps: string[] = []
const temp = () => { const at = mkdtempSync(join(tmpdir(), 'inventory-')); temps.push(at); return at }
afterAll(() => { for (const at of temps) rmSync(at, { recursive: true, force: true }) })
const write = (root: string, files: Record<string, string>) => {
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text) }
  return root
}

/** A plugin with two metadata groups, a prefix group, an internal skill, a broken skill, a script pair, an MCP server and an eval fixture. */
const plugin = write(temp(), {
  '.claude-plugin/plugin.json': JSON.stringify({ name: 'fixture-kit', description: 'A kit of fixture skills.' }),
  '.mcp.json': JSON.stringify({ mcpServers: { db: { command: 'bun', args: ['db.ts'] } } }),
  'skills/alpha/SKILL.md': '---\nname: alpha\ndescription: Routes alpha work. Use when starting.\nmetadata:\n  domain: alpha\n---\n| x | `/fixture-kit:alpha-make-thing` |\n',
  'skills/alpha-make-thing/SKILL.md': '---\nname: alpha-make-thing\ndescription: "Makes a thing, by asking first. More."\nargument-hint: "[thing]"\nmetadata:\n  domain: alpha\n  requires: fixture-kit:beta-help-x fixture-kit:gone\n---\nIntent: a thing, made.\n\n1. Run [run.ts](scripts/run.ts).\n',
  'skills/alpha-make-thing/scripts/run.ts': "// Makes the thing.\nimport { help } from './lib.ts'\nhelp()\n",
  'skills/alpha-make-thing/scripts/lib.ts': '// Helps.\nexport const help = () => {}\n',
  'skills/alpha-make-thing/scripts/run.test.ts': 'export {}\n',
  'skills/alpha-make-thing/references/guide.md': '# Guide\n',
  'skills/alpha-make-thing/evals/trigger/one/skills/ghost/SKILL.md': '---\nname: ghost\n---\n',
  'skills/beta-help-x/SKILL.md': '---\nname: beta-help-x\ndescription: Helps with x.\n---\nQuery with `mcp__db__query`. See [the other](../beta-read-y/SKILL.md).\n',
  'skills/beta-read-y/SKILL.md': '---\nname: beta-read-y\ndescription: Reads y.\nuser-invocable: false\n---\nBody.\n',
  'skills/lone/SKILL.md': 'No front matter at all.\n',
  'notes/private.md': 'Not a skill file.\n',
})
const found = suite(plugin)
const of = (id: string) => found.nodes.find(node => node.id === id)!

test('suite finds every skill under skills/, the scripts but tests, and the declared MCP server, and no eval fixture', () => {
  expect(found.plugin).toEqual({ name: 'fixture-kit', description: 'A kit of fixture skills.' })
  expect(found.nodes.map(node => `${node.kind} ${node.id}`).sort()).toEqual([
    'door alpha', 'internal beta-read-y', 'script skills/alpha-make-thing/scripts/lib.ts', 'script skills/alpha-make-thing/scripts/run.ts',
    'server mcp:db', 'typed alpha-make-thing', 'typed beta-help-x', 'typed lone',
  ])
  expect(of('mcp:db').hint).toBe('bun db.ts')
  expect(of('alpha-make-thing').files).toEqual(['skills/alpha-make-thing/references/guide.md'])
  expect(found.warnings).toEqual([])
})

test('groups come from metadata.domain, then a shared name prefix, then the plugin name; scripts and servers come last', () => {
  expect(found.nodes.filter(node => node.kind !== 'script' && node.kind !== 'server').map(node => `${node.id} ${node.domain}`).sort())
    .toEqual(['alpha alpha', 'alpha-make-thing alpha', 'beta-help-x beta', 'beta-read-y beta', 'lone fixture-kit'])
  expect(found.domains.map(domain => `${domain.id} ${domain.row}`)).toEqual(['alpha 0', 'beta 0', 'fixture-kit 0', ':scripts 1', ':tools 1'])
  expect(found.domains[0]!.text).toBe('Routes alpha work.')
  expect(found.domains[1]!.text).toBe('2 skills.')
})

test('links: a head routes, requires and names use, a skill runs its scripts, scripts import, a skill calls a server', () => {
  const ids = new Set(found.nodes.map(node => node.id))
  expect(found.edges.filter(edge => !ids.has(edge.a) || !ids.has(edge.b) || edge.a === edge.b)).toEqual([])
  expect(found.edges).toContainEqual({ a: 'alpha', b: 'alpha-make-thing', k: 'routes' })
  expect(found.edges).toContainEqual({ a: 'alpha-make-thing', b: 'beta-help-x', k: 'uses' })
  expect(found.edges).toContainEqual({ a: 'beta-help-x', b: 'beta-read-y', k: 'uses' })
  expect(found.edges).toContainEqual({ a: 'alpha-make-thing', b: 'skills/alpha-make-thing/scripts/run.ts', k: 'runs' })
  expect(found.edges).toContainEqual({ a: 'skills/alpha-make-thing/scripts/run.ts', b: 'skills/alpha-make-thing/scripts/lib.ts', k: 'imports' })
  expect(found.edges).toContainEqual({ a: 'beta-help-x', b: 'mcp:db', k: 'calls' })
})

test('a shell command is no link to a skill that shares its program name', () => {
  const names = new Set(['git', 'mid'])
  expect(named('Run `git diff`, then `git worktree list`.', names)).toEqual([])
  expect(named('Use `lucid:git`, then `/lucid:mid now`.', names)).toEqual(['git', 'mid'])
})

test('a file that does not parse gives warnings, never a throw', () => {
  expect(of('lone').warnings).toEqual(['SKILL.md has no front matter.'])
  expect(of('alpha-make-thing').warnings).toEqual(['Requires gone, which does not exist.'])
  const broken = write(temp(), { '.claude-plugin/plugin.json': '{ nope', '.mcp.json': '[', 'skills/a/SKILL.md': '---\nname: b\n---\n' })
  const result = suite(broken)
  expect(result.plugin.name).toBe(basename(broken))
  expect(result.warnings.length).toBe(2)
  expect(result.nodes.find(node => node.id === 'a')!.warnings).toEqual(['The front matter names it b, not a.'])
})

test('a skill node carries its intent, its whole description and its front matter fields', () => {
  const x = of('alpha-make-thing')
  expect(x.hint).toBe('a thing, made.')
  expect(x.about).toBe('Makes a thing, by asking first. More.')
  expect(x.fields).toEqual([['Invocable', ['yes']], ['Argument hint', ['[thing]']], ['Metadata', ['domain: alpha', 'requires: fixture-kit:beta-help-x fixture-kit:gone']]])
})

test('a skill carries the name a user starts it by, and a Front Door the situations of its Match table', () => {
  expect(of('alpha').full).toBe('fixture-kit:alpha')
  expect(situations('| Situation | Delegate to |\n|---|---|\n| a bug to fix | `lucid:x`, then `lucid:y` |\n| see `x` | none |\n')).toEqual(['a bug to fix'])
  const { nodes, domains } = suite(PLUGIN), doors = nodes.filter(node => node.kind === 'door')
  expect(doors.find(node => node.id === 'inquiry')!.full).toBe('lucid:inquiry')
  // Those of ask and dream have no table to choose from, and an old name has none at all.
  for (const door of doors) expect(door.asks!.length, door.id).toBeGreaterThan(door.id === 'ask' || door.id === 'dream' || door.isOld ? -1 : 0)
  expect(domains).not.toEqual([])
})

test('every command the README teaches is the one the map shows, and the landing page starts with ask', async () => {
  const { server, stop } = serve(PLUGIN, temp(), { exit: () => {} })
  const home = await (await fetch(`http://127.0.0.1:${server.port}/`)).text()
  stop()
  const readme = readFileSync(join(PLUGIN, '..', '..', 'README.md'), 'utf8')
  // Each command once: more than one table can name it.
  const taught = [...new Set([...readme.matchAll(/^\| `(\/lucid:[\w-]+)` \|/gm)].map(match => match[1]!))]
  const shown = [...home.matchAll(/<dt><a href="[^"]+">([^<]+)<\/a>/g)].map(match => match[1]!)
  expect(shown[0]).toBe('/lucid:ask')
  expect(shown.sort()).toEqual(taught.sort())
})

test('the search finds the Front Door by what a user wants, by its name with the prefix, and by its command', () => {
  const { nodes, domains } = suite(PLUGIN), first = (query: string) => search(nodes, domains, query)[0]?.id
  expect(first('write code')).toBe('building')
  expect(first('fix a bug')).toBe('building')
  expect(first('lucid:git')).toBe('git')
  expect(first('/lucid:git')).toBe('git')
  expect(first('git')).toBe('git')
  expect(first('pull request')).toBe('git')
  expect(first('Use when')).toBeDefined()
  // An exact name comes before the Front Door it belongs to.
  expect(first('planning-chart-map')).toBe('planning-chart-map')
  expect(first('browse.ts')).toBe('skills/inventory-map-skills/scripts/browse.ts')
  for (const nothing of ['', ' ', '/', 'zzzz', 'git zzzz']) expect(search(nodes, domains, nothing)).toEqual([])
})

test('skills listed one by one in plugin.json group by their category folder, not by a name prefix', () => {
  const listed = write(temp(), {
    '.claude-plugin/plugin.json': JSON.stringify({ name: 'cats', skills: ['./skills/eng/to-a', './skills/eng/to-b', './skills/ops/run-c'] }),
    'skills/eng/to-a/SKILL.md': '---\nname: to-a\ndescription: A.\n---\n',
    'skills/eng/to-b/SKILL.md': '---\nname: to-b\ndescription: B.\n---\n',
    'skills/ops/run-c/SKILL.md': '---\nname: run-c\ndescription: C.\n---\n',
  })
  expect(suite(listed).nodes.map(node => `${node.id} ${node.domain}`).sort()).toEqual(['run-c ops', 'to-a eng', 'to-b eng'])
})

test('a folder that is not a plugin is searched for every SKILL.md, past node_modules and .git', () => {
  const loose = write(temp(), {
    'one/x-a/SKILL.md': '---\nname: x-a\ndescription: A.\n---\n',
    'two/deep/y-b/SKILL.md': '---\nname: y-b\ndescription: B.\n---\n',
    'node_modules/pkg/z/SKILL.md': '---\nname: z\n---\n',
    '.git/z/SKILL.md': '---\nname: z\n---\n',
  })
  const result = suite(loose)
  expect(result.nodes.map(node => `${node.id} ${node.domain}`).sort()).toEqual(['x-a one', 'y-b deep'])
  expect(result.plugin.name).toBe(basename(loose))
})

test('the map is of the Plugin this file is part of, by Skill Domain under its Front Doors', () => {
  const live = suite(PLUGIN)
  expect(live.plugin.name).toBe('Lucid')
  expect(live.nodes.filter(node => ['door', 'typed', 'internal'].includes(node.kind)).map(node => node.id).sort())
    .toEqual(readdirSync(join(PLUGIN, 'skills')).filter(name => existsSync(join(PLUGIN, 'skills', name, 'SKILL.md'))).sort())
  const doors = live.nodes.filter(node => node.kind === 'door').map(node => node.id).sort()
  // `handoff` is an extra Front Door of `workspace`, and `expedition` the old name of `exploring`, so they have no Skill Domain of their own.
  expect([...live.domains.filter(d => !d.id.startsWith(':')).map(d => d.id), 'handoff', 'expedition'].sort()).toEqual(doors)
  expect(live.nodes.filter(node => node.isOld).map(node => node.id)).toEqual(['expedition'])
  expect(live.nodes.find(node => node.id === 'handoff')!.domain).toBe('workspace')
  expect(live.nodes.find(node => node.id === 'inventory-map-skills')!.kind).toBe('internal')
  expect(live.edges).toContainEqual({ a: 'authoring', b: 'authoring-scope-skill', k: 'routes' })
  expect(live.domains.find(d => d.id === 'ask')!.row).toBe(0)
  expect(live.domains.find(d => d.id === 'language')!.layer).toBe(2)
  expect(live.edges.filter(edge => edge.breaks)).toEqual([])
  expect(live.nodes.some(node => node.label.includes('lucid-harness'))).toBe(false)
  expect(live.warnings).toEqual([])
})

test("the Plugin ships the repo's Layer Registry: after an edit, run cp layers.yaml plugins/lucid/", () => {
  const repo = join(PLUGIN, '..', '..')
  expect(readFileSync(join(PLUGIN, 'layers.yaml'), 'utf8')).toBe(readFileSync(join(repo, 'layers.yaml'), 'utf8'))
})

const skill = (name: string, body = 'Body.', front = '') => ({ [`skills/${name}/SKILL.md`]: `---\nname: ${name}\ndescription: ${name} works.\n${front}---\n${body}\n` })
const LAYERS = '- id: top\n  layer: 2\n  concern: The apex.\n  status: active\n- id: mid\n  layer: 1\n  concern: The middle.\n  status: active\n- id: side\n  layer: 1\n  concern: Beside it.\n  status: active\n- id: base\n  layer: 0\n  concern: The foundation.\n  status: active\n- id: idea\n  layer: 4\n  concern: Not built.\n  status: planned\n'

test('with a Layer Registry there is a row per Layer, highest first, then unlisted groups, then scripts', () => {
  const at = write(temp(), {
    'layers.yaml': LAYERS, ...skill('top'), ...skill('mid'), ...skill('mid-do-x'), ...skill('side'), ...skill('base-lone-y'),
    ...skill('extra'), ...skill('extra-do-z', 'Use `top`.'), 'skills/mid-do-x/scripts/run.ts': '// Runs.\n',
  })
  const { domains, edges, warnings } = suite(at)
  expect(domains.map(d => `${d.row} ${d.id} ${d.layer}`).sort()).toEqual(['0 idea 4', '1 top 2', '2 mid 1', '2 side 1', '3 base 0', '4 extra null', '5 :scripts undefined'])
  const by = (id: string) => domains.find(d => d.id === id)!
  expect(by('mid').concern).toBe('The middle.')
  expect(by('mid').note).toBeUndefined()
  expect(by('idea').note).toBe('No skills in this folder, status planned.')
  expect(by('extra').warnings).toEqual(['Not listed in layers.yaml.'])
  expect(edges.find(e => e.a === 'extra-do-z')!.breaks).toBeUndefined()
  expect(warnings).toEqual([])
})

test('a link breaks the Layer rule when it goes up, sideways, or past a Front Door', () => {
  const at = write(temp(), {
    'layers.yaml': LAYERS, ...skill('top', 'Use `mid` and `base-do-y`.'), ...skill('mid', 'Use `mid-do-x`, `side` and `base`.'), ...skill('mid-do-x', 'Use `top`.'),
    ...skill('side'), ...skill('base'), ...skill('base-do-y'),
  })
  const { nodes, edges } = suite(at)
  expect(edges.filter(e => e.breaks).map(e => `${e.a} ${e.b}`).sort()).toEqual(['mid side', 'mid-do-x top', 'top base-do-y'])
  const warned = (id: string) => nodes.find(node => node.id === id)!.warnings
  expect(warned('mid')).toEqual(['Links to side on Layer 1, which is not below its own Layer 1.'])
  expect(warned('mid-do-x')).toEqual(['Links to top on Layer 2, which is not below its own Layer 1.'])
  expect(warned('top')).toEqual(['Links to base-do-y, an Internal Skill of base, not to the Front Door.'])
})

test('a layers.yaml that does not parse or is something else gives a warning and the map without Layers', () => {
  for (const text of ['- id: [', 'layers:\n  - base\n', '- id: mid\n  layer: high\n', '']) {
    const { domains, warnings } = suite(write(temp(), { 'layers.yaml': text, ...skill('mid') }))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toStartWith('layers.yaml ')
    expect(domains.every(d => d.layer === undefined)).toBe(true)
  }
})

test('a walk skips another git checkout inside the folder, such as a worktree', () => {
  const loose = write(temp(), {
    'a/x-a/SKILL.md': '---\nname: x-a\n---\n',
    'wt/.git': 'gitdir: elsewhere\n',
    'wt/a/x-a/SKILL.md': '---\nname: x-a\n---\n',
  })
  expect(suite(loose).nodes.map(node => node.id)).toEqual(['x-a'])
})

test('a document is rendered without its front matter; a path outside the skill folders is not served', () => {
  const html = doc(plugin, 'skills/alpha-make-thing/SKILL.md')!
  expect(html).not.toContain('name: alpha-make-thing')
  expect(html).toContain('<a href="scripts/run.ts">')
  expect(doc(plugin, 'skills/alpha-make-thing/scripts/run.ts')).toStartWith('<pre class="code"><code>')
  for (const path of ['../x', '.mcp.json', 'notes/private.md', 'skills/../.mcp.json', 'skills/alpha/../../.mcp.json', 'skills/missing/SKILL.md', 'skills', 'skills/alpha']) expect(doc(plugin, path)).toBeNull()
})

test('the page of Lucid itself shows no text that is written for Claude', () => {
  const lucid = suite(PLUGIN), page = landing(lucid)
  expect(lucid.nodes.filter(node => node.kind === 'door' && !node.card).map(node => node.id)).toEqual([])
  expect(page).not.toContain('Use when')
})

test('the landing page puts the first sentence of the description on its own line', () => {
  const hero = (description: string) => String(Hero({ name: 'Kit', description, counts: '' }))
  expect(hero('Big Words For Any Trip. Skills that help you pack.')).toContain('<p class="lead"><b>Big Words For Any Trip.</b> Skills that help you pack.</p>')
  expect(hero('One sentence only.')).toContain('<p class="lead">One sentence only.</p>')
  expect(hero('')).not.toContain('class="lead"')
})

test('serve answers health, the script and both pages with the plugin name, and shutdown removes the port file', async () => {
  const data = temp()
  let exited = false
  const { server } = serve(plugin, data, { exit: () => { exited = true } })
  const at = (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${server.port}${path}`, init)
  expect(server.hostname).toBe('127.0.0.1')
  expect(await (await at('/health')).json()).toEqual({ app: 'inventory', root: plugin })
  const script = await at('/client.js')
  expect(script.headers.get('content-type')).toStartWith('text/javascript')
  const code = await script.text()
  expect(code).not.toContain(': Node[]')
  // What the script imports is served under the name it is imported by.
  for (const [, name] of code.matchAll(/from ['"]\.(\/[^'"]+)['"]/g)) {
    const part = await at(name!)
    expect(part.headers.get('content-type')).toStartWith('text/javascript')
    expect(await part.text()).not.toContain(': Node[]')
  }
  const home = await (await at('/')).text()
  expect(home).toContain('<title>fixture-kit</title>')
  expect(home).toContain('A kit of fixture skills.')
  expect(home).toContain('Dream beyond the horizon')
  expect(home).toContain('src="/gem.webp"')
  expect(home).toContain('5 skills · 2 scripts · 1 MCP server')
  expect(home).toContain('href="/graph#/skill/alpha-make-thing">/fixture-kit:alpha-make-thing</a>')
  // Internal skills are folded away: a user cannot start them.
  expect(home).toContain('<details class="e-base"><summary>1 internal skill</summary><p><span>beta-read-y</span></p></details>')
  // What the group says already is not said again beside the command; when to use it is.
  expect(home).toContain('<p class="e-more">Routes alpha work.</p>')
  expect(home).toContain('>/fixture-kit:alpha</a></dt><dd>Use when starting.</dd>')
  for (const old of ['Developer Plugin', 'By the team']) expect(home).not.toContain(old)
  expect(home).not.toContain('/api/team')
  const graphPage = await (await at('/graph')).text()
  expect(graphPage).toContain('<title>fixture-kit: graph</title>')
  expect(graphPage).toContain('class="k-loading"')
  // What a screen reader goes by: a main region with a heading, a native dialog, and a combobox that names its list.
  expect(graphPage).toMatch(/<main><h1 class="vh">fixture-kit: skill graph<\/h1>/)
  expect(graphPage).toMatch(/<dialog id="guide"[^>]* aria-label="/)
  expect(graphPage).toMatch(/<input id="q"[^>]* role="combobox"[^>]* aria-controls="ql"/)
  expect(graphPage).toContain('<div id="ql" role="listbox"')
  expect((await at('/logo.svg')).headers.get('content-type')).toBe('image/svg+xml')
  for (const gem of ['/gem.webp', '/gem-still.webp']) {
    const image = await at(gem)
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
  }
  expect((await at('/fonts/Inter.woff2')).status).toBe(200)
  expect((await at('/api/team')).status).toBe(404)
  expect((await at('/fonts/../scripts/browse.ts')).status).toBe(404)
  expect((await at('/api/doc?path=../package.json')).status).toBe(404)
  expect((await at('/api/doc?path=skills/beta-help-x/SKILL.md')).status).toBe(200)
  expect(readdirSync(data)).toEqual([portFileOf(plugin)])
  expect(await (await at('/shutdown', { method: 'POST' })).text()).toBe('bye')
  await Bun.sleep(150)
  expect(existsSync(join(data, portFileOf(plugin)))).toBe(false)
  expect(exited).toBe(true)
})

test('open reuses a live server, and starts a new one when the port file names a dead port', async () => {
  const data = temp()
  const opened: string[] = []
  const running = serve(plugin, data, { exit: () => {} })
  expect(await open(plugin, data, url => opened.push(url))).toBe(`http://127.0.0.1:${running.server.port}/`)
  running.stop()
  writeFileSync(join(data, portFileOf(plugin)), JSON.stringify({ port: 9, pid: 0, root: plugin }))
  const url = await open(plugin, data, link => opened.push(link))
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/)
  expect(url).not.toBe(`http://127.0.0.1:${running.server.port}/`)
  expect(opened).toHaveLength(2)
  await fetch(new URL('/shutdown', url), { method: 'POST' })
  await Bun.sleep(300)
}, 15_000)

test('with no program to open a browser, the command still prints the URL of a server that answers, and exits 0', async () => {
  const data = temp()
  const env: Record<string, string | undefined> = { ...process.env }
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key]
  const run = Bun.spawnSync([process.execPath, join(import.meta.dir, 'browse.ts'), 'open', data], { env: { ...env, PATH: temp() } })
  // The server is up either way, so it is stopped before anything is checked.
  const { port } = JSON.parse(readFileSync(join(data, portFileOf(PLUGIN)), 'utf8')) as { port: number }
  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json()
  await fetch(`http://127.0.0.1:${port}/shutdown`, { method: 'POST' })
  await Bun.sleep(300)
  expect(run.stderr.toString()).toBe('')
  expect(run.stdout.toString()).toBe(`http://127.0.0.1:${port}/\n`)
  expect(run.exitCode).toBe(0)
  expect(health).toEqual({ app: 'inventory', root: PLUGIN })
}, 15_000)

test('h escapes text and attribute values', () => {
  expect(String(h('a', { href: '/x?a=1&b="2"' }, '<script>', h('b', null, "it's")))).toBe('<a href="/x?a=1&amp;b=&quot;2&quot;">&lt;script&gt;<b>it&#39;s</b></a>')
  expect(escape('<&>')).toBe('&lt;&amp;&gt;')
})

test('the pages load from an installed plugin, with no tsconfig.json above them and no react', () => {
  const at = temp()
  cpSync(import.meta.dir, join(at, 'scripts'), { recursive: true })
  const run = Bun.spawnSync([process.execPath, '--no-install', '-e', "await import('./scripts/pages.tsx')"], { cwd: at })
  expect(run.stderr.toString()).toBe('')
  expect(run.exitCode).toBe(0)
})

test('the skill may run its own command without a question, and nothing else', () => {
  const skill = readFileSync(join(import.meta.dir, '..', 'SKILL.md'), 'utf8')
  const dir = '/h/.claude/plugins/cache/lucid/lucid/1.2.3/skills/inventory-map-skills'
  const fill = (text: string) => text.replaceAll('${CLAUDE_SKILL_DIR}', dir).replaceAll('${CLAUDE_PLUGIN_DATA}', '/h/.claude/plugins/data/lucid')
  const command = fill(/^ *(bun .*)$/m.exec(skill)![1]!), rule = fill(/^allowed-tools: Bash\((.*)\)\r?$/m.exec(skill)![1]!)
  // As Claude Code reads the rule: a star stands for any text, and the rest is word for word.
  const isApproved = (text: string) => new RegExp(`^${rule.split('*').map(part => part.replace(/[.\\/()+?$^|[\]{}]/g, '\\$&')).join('.*')}$`).test(text)
  const rest = `"${dir}/scripts/browse.ts" open "/h/.claude/plugins/data/lucid"`
  expect(command).toBe(`bun --cwd=/ ${rest}`)
  expect(isApproved(command)).toBe(true)
  for (const other of [
    `bun ${rest}`,
    `bun --cwd=/h/project ${rest}`,
    `bun --cwd=/ --cwd=/h/project ${rest}`,
    `bun --preload "/h/other.ts" ${rest}`,
    `bun --cwd=/ --preload "/h/other.ts" ${rest}`,
    `bun --cwd=/ -e "1" ${rest}`,
    `bun --cwd=/ "/h/other.ts" open "/h/.claude/plugins/data/lucid"`,
    `bun --cwd=/ "/h/other.ts" ${rest}`,
    `bun --cwd=/ "/h/browse.ts" open "/h/.claude/plugins/data/lucid"`,
    `bun --cwd=/ "${dir}/scripts/../../other/scripts/browse.ts" open "/h/.claude/plugins/data/lucid"`,
    `bun x a-package ${rest}`,
    `bun --cwd=/ x a-package ${rest}`,
  ]) expect(isApproved(other), other).toBe(false)
})

test('the command takes the data folder only, and starts no server with anything more', () => {
  const data = temp()
  for (const args of [[], ['open'], ['open', data, 'alpha'], ['open', plugin, data, 'alpha']]) {
    const run = Bun.spawnSync([process.execPath, join(import.meta.dir, 'browse.ts'), ...args])
    expect(run.stderr.toString()).toBe('usage: bun --cwd=/ browse.ts open <the full path of the data folder>\n')
    expect(run.exitCode).toBe(2)
  }
  expect(readdirSync(data)).toEqual([])
})
