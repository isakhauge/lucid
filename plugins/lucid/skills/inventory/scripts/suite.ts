// A folder of skills as its files say it: every skill, script and declared MCP server, the groups they fall in, and
// the links between them, read live from disk. browse.ts serves it to the graph page as /api/suite.
//
//   import { suite } from './suite.ts'
//   const { plugin, nodes, edges, domains, warnings } = suite(root)
//
// Needs Bun 1.3.8 or newer. No packages.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'

export type Skill = {
  /** The file that holds it: a SKILL.md, or for an Internal Skill `references/<skill>-<verb>-<object>.md` of the skill it belongs to. */
  name: string, dir: string, file: string, isInternal: boolean, text: string, front: Record<string, string>, meta: Record<string, string>, body: string,
}

const unquote = (value = '') => value.replace(/^(["'])(.*)\1$/, '$2')

/** The front matter of a SKILL.md as flat key and value, `metadata` apart (a nested block or inline JSON), and the body after it. */
export function frontmatter(text: string): { front: Record<string, string>, meta: Record<string, string>, body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
  if (!match) return { front: {}, meta: {}, body: text }
  const front: Record<string, string> = {}
  const meta: Record<string, string> = {}
  let last = ''
  for (const line of match[1]!.split(/\r?\n/)) {
    const pair = /^([\w-]+):\s*(.*)$/.exec(line)
    if (pair) { last = pair[1]!; front[last] = pair[2]!.trim(); continue }
    const nested = /^\s+([\w-]+):\s*(.*)$/.exec(line)
    if (nested && last === 'metadata') meta[nested[1]!] = unquote(nested[2]!.trim())
  }
  if (front.metadata?.startsWith('{')) {
    try { for (const [key, value] of Object.entries(JSON.parse(front.metadata) as Record<string, unknown>)) meta[key] = String(value) } catch {}
  }
  return { front, meta, body: text.slice(match[0].length) }
}

/** A JSON file; null when there is none, and a warning too when it does not parse. */
function readJson(path: string, label: string, warnings: string[]): Record<string, unknown> | null {
  if (!existsSync(path)) return null
  try { return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown> }
  catch (error) { warnings.push(`${label} does not parse: ${(error as Error).message.split(/\r?\n/)[0]}`); return null }
}

/** A plugin's manifest, `.claude-plugin/plugin.json`. */
const manifest = (dir: string, warnings: string[], label = '.claude-plugin/plugin.json') => readJson(join(dir, '.claude-plugin', 'plugin.json'), label, warnings)
/** A marketplace's manifest, `.claude-plugin/marketplace.json`. */
const catalog = (root: string, warnings: string[]) => readJson(join(root, '.claude-plugin', 'marketplace.json'), '.claude-plugin/marketplace.json', warnings)

const text = (value: unknown) => typeof value === 'string' ? value : undefined

/** The title and lead of the landing page: the plugin's or the marketplace's name and description, or the folder's name. */
export function pluginInfo(root: string, warnings: string[] = []): { name: string, description: string } {
  const plugin = manifest(root, warnings)
  const market = plugin ? null : catalog(root, warnings)
  const about = market?.metadata as Record<string, unknown> | undefined
  return {
    name: text(plugin?.displayName) ?? text(plugin?.name) ?? text(market?.name) ?? basename(resolve(root)),
    description: text(plugin?.description) ?? text(market?.description) ?? text(about?.description) ?? '',
  }
}

const SKIP = new Set(['node_modules', '.git'])
const isDir = (path: string) => { try { return statSync(path).isDirectory() } catch { return false } }
const hasSkill = (dir: string) => existsSync(join(dir, 'SKILL.md'))

/** Every folder under `dir` that holds a SKILL.md. A skill folder is not searched further, so the fixtures in its evals
 *  stay out, and neither is another git checkout inside it, such as a worktree. */
function walk(dir: string, top = true): string[] {
  if (hasSkill(dir)) return [dir]
  if (!top && existsSync(join(dir, '.git'))) return []
  let entries: string[] = []
  try { entries = readdirSync(dir) } catch { return [] }
  return entries.filter(name => !SKIP.has(name) && isDir(join(dir, name))).flatMap(name => walk(join(dir, name), false))
}

export type Located = {
  dirs: string[],
  /** The searched folders that are no skill themselves, with the name a skill directly in one is grouped under. */
  containers: Map<string, string>,
  /** The plugins found, whose MCP servers count. */
  plugins: string[],
}

/** Where the skills of one plugin are: its `skills/` folder and the paths in its manifest's `skills`. */
function inPlugin(dir: string, warnings: string[], label?: string): Located {
  const plugin = manifest(dir, warnings, label)
  const name = text(plugin?.name) ?? basename(dir)
  const listed = plugin?.skills
  const paths = typeof listed === 'string' ? [listed] : Array.isArray(listed) ? listed.filter((p): p is string => typeof p === 'string') : []
  const searched = ['skills', ...paths].map(path => resolve(dir, path)).filter(isDir)
  const containers = new Map(searched.filter(one => !hasSkill(one)).map(one => [one, basename(one) === 'skills' ? name : basename(one)] as const))
  const dirs = searched.flatMap(one => hasSkill(one) ? [one] : readdirSync(one).map(entry => join(one, entry)).filter(path => isDir(path) && hasSkill(path)))
  return { dirs, containers, plugins: [dir] }
}

/** Where the skills of `root` are: as a plugin's when it is one, as each local plugin's of a marketplace, else every
 *  SKILL.md under it. A skill directly in a container has no group by folder, since the folder only holds skills. */
export function located(root: string, warnings: string[] = []): Located {
  const at = resolve(root)
  let parts: Located[]
  const market = existsSync(join(at, '.claude-plugin', 'plugin.json')) || existsSync(join(at, 'skills')) ? null : catalog(at, warnings)
  if (!market) parts = existsSync(join(at, '.claude-plugin', 'plugin.json')) || existsSync(join(at, 'skills'))
    ? [inPlugin(at, warnings)]
    : [{ dirs: walk(at), containers: new Map([[at, basename(at)]]), plugins: [at] }]
  else {
    const entries = Array.isArray(market.plugins) ? market.plugins as Record<string, unknown>[] : []
    const sources = entries.map(entry => text(entry?.source)).filter((source): source is string => !!source && isDir(resolve(at, source)))
    parts = sources.map(source => inPlugin(resolve(at, source), warnings, `${source}/.claude-plugin/plugin.json`))
  }
  return {
    dirs: [...new Set(parts.flatMap(part => part.dirs))].sort(),
    containers: new Map(parts.flatMap(part => [...part.containers])),
    plugins: parts.flatMap(part => part.plugins),
  }
}

/** The skill folders of `root`. */
export const skillDirs = (root: string, warnings: string[] = []) => located(root, warnings).dirs

export function skillsIn(root: string, warnings: string[] = []): Skill[] {
  return skillDirs(root, warnings).flatMap(dir => {
    const file = join(dir, 'SKILL.md'), text = readFileSync(file, 'utf8'), name = basename(dir)
    return [{ name, dir, file, isInternal: false, text, ...frontmatter(text) }, ...internalIn(dir, name)]
  })
}

/** The Internal Skills of a skill. Each has no front matter: its name is its title, and the line below says what it does. */
function internalIn(dir: string, skill: string): Skill[] {
  let files: string[] = []
  try { files = readdirSync(join(dir, 'references')).filter(file => file.startsWith(`${skill}-`) && file.endsWith('.md')).sort() } catch {}
  return files.map(one => {
    const file = join(dir, 'references', one), text = readFileSync(file, 'utf8'), name = one.slice(0, -3)
    const description = /^# .*\r?\n\s*([^\s#].*)$/m.exec(text)?.[1]?.trim() ?? ''
    return { name, dir, file, isInternal: true, text, front: { name, description }, meta: {}, body: text }
  })
}

/** Skill names that are also a program: `git diff` is a shell command, not a link to the skill. */
const PROGRAMS = new Set(['git'])

/** The skills a text names: in backticks (`name`, `/name`, `plugin:name`, `/plugin:name args`) or as a link to their file. */
export function named(text: string, names: Set<string>): string[] {
  const found: string[] = []
  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    const [first, ...args] = match[1]!.trim().split(/\s+/)
    if (PROGRAMS.has(first!) && args.length) continue
    const token = first!.replace(/^\//, '').replace(/^[\w.-]+:/, '')
    if (names.has(token)) found.push(token)
  }
  for (const match of text.matchAll(/\]\(([^)\s]*?)([\w.-]+)\/SKILL\.md\)/g)) if (names.has(match[2]!)) found.push(match[2]!)
  for (const match of text.matchAll(/\]\((?:[^)\s]*\/)?([\w.-]+)\.md\)/g)) if (match[1]!.includes('-') && names.has(match[1]!)) found.push(match[1]!)
  return [...new Set(found)]
}

/** A skill's `Intent:` line: why it exists and what it never trades away. */
export function intentOf(body: string): string | undefined {
  return /^Intent:\s*(.+)$/m.exec(body)?.[1]?.trim()
}

/** The text of a skill's "Next" step: from `**Next**` to the next numbered step or heading. */
export function nextStep(body: string): string | null {
  const match = /^\d+\. \*\*Next\*\*[\s\S]*?(?=^\d+\. |^#|(?![\s\S]))/m.exec(body)
  return match ? match[0] : null
}

const SCRIPT = /\.(?:tsx?|m?js|py|sh|ps1)$/
/** Every script under a folder, tests, node_modules and evals left out. */
export function scriptsIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return SKIP.has(entry.name) || entry.name === 'evals' ? [] : scriptsIn(path)
    return SCRIPT.test(entry.name) && !/\.test\.\w+$/.test(entry.name) ? [path] : []
  })
}

/** The text under a `## <heading>`, up to the next `## ` heading; null when there is no such heading. */
export function section(body: string, heading: string): string | null {
  const match = new RegExp(`^## ${heading}\\r?\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(body)
  return match ? match[1]! : null
}

export type Kind = 'door' | 'typed' | 'internal' | 'script' | 'server'
export type Node = {
  id: string, kind: Kind, domain: string, label: string, hint: string,
  path?: string, files?: string[], takes?: string, intent?: string, warnings: string[],
  /** A skill's whole description, and its other front matter fields as label and values, for the details panel. */
  about?: string, fields?: [string, string[]][],
  /** From the Layer Registry: why an extra Front Door exists. Its Skill Domain has the concern of the main one. */
  concern?: string,
  /** From the Layer Registry: what a Front Door gives a user, in words for them. Its description is written for agents. */
  card?: string,
  /** The situations a Front Door takes, the first column of its Match table. */
  asks?: string[],
  /** Whether it is deprecated, such as the old name of a command. */
  isOld?: boolean,
}
export type Edge = {
  a: string, b: string, k: 'routes' | 'next' | 'uses' | 'runs' | 'calls' | 'imports',
  /** Why the link breaks the Layer rule, when it does. */
  breaks?: string,
}
export type Domain = {
  id: string, title: string, text: string, row: number, warnings: string[],
  /** The group's Layer, null for one the Layer Registry does not list; absent with no registry, and on scripts and servers. */
  layer?: number | null,
  /** From the Layer Registry: why the group exists, and what to say of an entry that has no skills. */
  concern?: string, note?: string,
  /** The card of its main Front Door. */
  card?: string,
  /** The names of its extra Front Doors; absent when it has none. */
  also?: string[],
}

/** By id. `doors` holds the concern and the card of each extra Front Door, by name. */
export type Registry = Map<string, { layer: number, concern: string, card?: string, status: string, doors: Map<string, { concern: string, card?: string }> }>

/** Lucid's own Layer Registry, which comes with this skill. It also says which skills are Lucid's, in a folder that holds others too. */
export const OWN_REGISTRY = join('skills', 'inventory', 'assets', 'layers.yaml')

/** The Layer Registry in `root`, its `layers.yaml`, or else Lucid's own. Null when there is none, and a warning too when it is not a list of
 *  ids with a Layer. */
export function registryOf(root: string, warnings: string[] = []): Registry | null {
  const label = 'layers.yaml', path = [join(root, label), join(root, OWN_REGISTRY)].find(existsSync) ?? join(root, label)
  if (!existsSync(path)) return null
  let data: unknown
  try { data = Bun.YAML.parse(readFileSync(path, 'utf8')) }
  catch (error) { warnings.push(`${label} does not parse: ${(error as Error).message.split(/\r?\n/)[0]}`); return null }
  const list = Array.isArray(data) ? data as (Record<string, unknown> | null)[] : []
  if (!list.length || !list.every(one => typeof one?.id === 'string' && Number.isInteger(one.layer))) {
    warnings.push(`${label} is not a list of Skill Domains with an id and a whole-number layer, so no Layers are shown.`)
    return null
  }
  const doorsOf = (value: unknown) => new Map((Array.isArray(value) ? value as (Record<string, unknown> | null)[] : [])
    .flatMap(door => typeof door?.name === 'string' ? [[door.name, { concern: text(door.concern) ?? '', card: text(door.card) }] as const] : []))
  return new Map(list.map(one => [one!.id as string, { layer: one!.layer as number, concern: text(one!.concern) ?? '', card: text(one!.card), status: text(one!.status) ?? '', doors: doorsOf(one!.doors) }]))
}

/** The groups per row of the map without Layers; scripts and MCP servers share the last row. */
const PER_ROW = 4

/** The group of each skill: its `metadata.domain`; else the registered Skill Domain that its first name part leads to (`homes`), or the Front Door of that name (a Skill Domain,
 *  as in Lucid: `git` and `git-write-commit`); else its parent folder, when that folder groups skills rather than
 *  only holding them (not a container); else a name prefix that two or more skills share; else its container's name. */
export function groupsOf(skills: Skill[], containers: Map<string, string> = new Map(), homes: Map<string, string> = new Map()): Map<string, string> {
  const out = new Map<string, string>()
  // A Front Door only when it has at least one skill under its name; a lone skill named like a prefix groups nothing.
  const doors = new Set(skills.map(skill => skill.name).filter(name => skills.some(other => other.name.startsWith(`${name}-`))))
  const rest = skills.filter(skill => {
    const door = skill.name.split('-')[0]!
    if (skill.meta.domain) out.set(skill.name, skill.meta.domain)
    else if (homes.has(door) || doors.has(door)) out.set(skill.name, homes.get(door) ?? door)
    else if (!containers.has(dirname(skill.dir))) out.set(skill.name, basename(dirname(skill.dir)))
    return !out.has(skill.name)
  })
  // The shortest prefix depth that gives a shared group; a prefix of one skill does not count, nor one that every skill has.
  for (const depth of [1, 2]) {
    const prefix = (name: string) => name.split('-').length > depth ? name.split('-').slice(0, depth).join('-') : null
    const count = new Map<string, number>()
    for (const skill of rest) { const p = prefix(skill.name); if (p) count.set(p, (count.get(p) ?? 0) + 1) }
    const shared = new Set([...count].filter(([, n]) => n >= 2).map(([p]) => p))
    if (!shared.size || (shared.size === 1 && count.get([...shared][0]!) === skills.length)) continue
    for (const skill of rest) { const p = prefix(skill.name); if (p && shared.has(p)) out.set(skill.name, p) }
    break
  }
  for (const skill of rest) if (!out.has(skill.name)) out.set(skill.name, containers.get(dirname(skill.dir)) ?? basename(dirname(skill.dir)))
  return out
}

/** The MCP servers each plugin's `.mcp.json` and `mcpServers` declare, by name, with how each starts. They are never started. */
function serversIn(plugins: string[], root: string, warnings: string[]): { name: string, how: string }[] {
  const out = new Map<string, string>()
  const label = (path: string) => relative(root, path).replaceAll('\\', '/') || path
  const add = (servers: unknown) => {
    if (!servers || typeof servers !== 'object') return
    for (const [name, value] of Object.entries(servers as Record<string, Record<string, unknown>>)) {
      const how = typeof value?.url === 'string' ? value.url : [value?.command, ...Array.isArray(value?.args) ? value.args : []].filter(Boolean).join(' ')
      out.set(name, String(how))
    }
  }
  for (const dir of plugins) {
    add(readJson(join(dir, '.mcp.json'), label(join(dir, '.mcp.json')), warnings)?.mcpServers)
    const declared = manifest(dir, [])?.mcpServers
    if (typeof declared === 'string') add(readJson(resolve(dir, declared), label(resolve(dir, declared)), warnings)?.mcpServers)
    else add(declared)
  }
  return [...out].map(([name, how]) => ({ name, how }))
}

export const firstSentence = (text: string) => text.split(/(?<=\.)\s/)[0] ?? ''
const repoPath = (root: string, path: string) => relative(root, path).replaceAll('\\', '/')

const FIELD: Record<string, string> = { compatibility: 'Needs', license: 'License', metadata: 'Metadata' }
/** The front matter fields past name and description, as label and values: a YAML list or map gives one value per item. */
export function fields(text: string): [string, string[]][] {
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)?.[1] ?? ''
  const found = new Map<string, string[]>()
  let last = ''
  for (const line of head.split(/\r?\n/)) {
    const pair = /^([\w-]+):\s*(.*)$/.exec(line)
    if (pair) { last = pair[1]!; found.set(last, pair[2]!.trim() ? [unquote(pair[2]!.trim())] : []); continue }
    const item = /^\s+-\s+(.*)$/.exec(line) ?? /^\s+([\w-]+:\s*.*)$/.exec(line)
    if (item && last) found.get(last)!.push(unquote(item[1]!.trim()))
  }
  found.delete('name')
  found.delete('description')
  const order = Object.keys(FIELD)
  return [...found].filter(([, values]) => values.length)
    .sort(([a], [b]) => (order.indexOf(a) + 1 || order.length + 1) - (order.indexOf(b) + 1 || order.length + 1))
    .map(([key, values]) => [FIELD[key] ?? key, values])
}

/** The situations in a Front Door's Match table: the first cell of each row whose second one names a skill. */
export function situations(body: string): string[] {
  return [...body.matchAll(/^\|\s*([^|\n]+?)\s*\|[^|\n]*(?:`\/?[\w.-]+:[\w.-]+`|\]\([^)\s]+\.md\))[^|\n]*\|/gm)].map(match => match[1]!)
}

/** Every skill, script and declared MCP server under `root`, their groups, and the links between them. A file that does not parse gives warnings, never a throw. */
export function suite(root: string): { plugin: { name: string, description: string }, nodes: Node[], edges: Edge[], domains: Domain[], warnings: string[] } {
  const warnings: string[] = []
  const place = located(root, warnings)
  const registry = registryOf(root, warnings)
  // Copied without the plugin, Lucid lies in a folder of skills beside those of others, which are not on its map.
  const isCopied = !!registry && existsSync(join(root, OWN_REGISTRY)) && !manifest(root, [])
  const own = new Set([...registry ?? []].flatMap(([id, { doors }]) => [id, ...doors.keys()]))
  const skills = skillsIn(root, []).filter(skill => !isCopied || own.has(basename(skill.dir)))
  const names = new Set(skills.map(skill => skill.name))
  const extra = new Map([...registry ?? []].flatMap(([id, { doors }]) => [...doors].map(([name, door]) => [name, { id, ...door }] as const)))
  const group = groupsOf(skills, place.containers, new Map([...[...extra].map(([name, { id }]) => [name, id] as const), ...[...registry?.keys() ?? []].map(id => [id, id] as const)]))
  const plugin = isCopied ? { name: 'Lucid', description: '' } : pluginInfo(root, [])
  const nodes: Node[] = []
  const edges: Edge[] = []
  const seen = new Set<string>()
  const link = (a: string, b: string, k: Edge['k']) => {
    if (a === b || seen.has(`${a}\n${b}`)) return
    seen.add(`${a}\n${b}`)
    edges.push({ a, b, k })
  }

  // MCP servers, as declared; a skill calls one when it names its tools (mcp__<server>__) or the server in backticks.
  const servers = serversIn(place.plugins, root, warnings)
  for (const server of servers) nodes.push({ id: `mcp:${server.name}`, kind: 'server', domain: ':tools', label: server.name, hint: server.how, warnings: [] })

  // Skills and their scripts
  const scripts: { id: string, path: string }[] = []
  for (const skill of skills) {
    const own: string[] = []
    if (!Object.keys(skill.front).length) own.push('SKILL.md has no front matter.')
    else if (unquote(skill.front.name) !== skill.name) own.push(`The front matter names it ${unquote(skill.front.name) || 'nothing'}, not ${skill.name}.`)
    const requires = (skill.meta.requires ?? '').split(/\s+/).filter(Boolean).map(ref => ref.replace(/^[\w.-]+:/, ''))
    for (const name of requires.filter(name => !names.has(name))) own.push(`Requires ${name}, which does not exist.`)

    let files: string[] = []
    if (!skill.isInternal) try {
      files = readdirSync(skill.dir, { recursive: true, encoding: 'utf8' }).map(file => file.replaceAll('\\', '/'))
        .filter(file => file.endsWith('.md') && file !== 'SKILL.md' && !file.startsWith('evals/') && !names.has(basename(file, '.md'))).sort().map(file => repoPath(root, join(skill.dir, file)))
    } catch {}
    const domain = group.get(skill.name)!
    const description = unquote(skill.front.description)
    const isDoor = skill.name === domain || extra.get(skill.name)?.id === domain
    nodes.push({
      id: skill.name, kind: isDoor ? 'door' : skill.isInternal || skill.front['user-invocable'] === 'false' ? 'internal' : 'typed', domain,
      label: skill.name, hint: intentOf(skill.body) ?? firstSentence(description), path: repoPath(root, skill.file),
      files, takes: /^Takes:\s*(.*)$/m.exec(skill.body)?.[1]?.trim(), intent: intentOf(skill.body), warnings: own,
      about: description || undefined, fields: skill.isInternal ? [] : fields(skill.text),
      asks: isDoor ? situations(skill.body) : undefined, concern: isDoor && skill.name !== domain ? extra.get(skill.name)!.concern || undefined : undefined,
      card: isDoor ? (skill.name === domain ? registry?.get(domain) : extra.get(skill.name))?.card : undefined,
      isOld: skill.meta.status === 'deprecated' || undefined,
    })

    // A Front Door routes to the skills it names, as does a ## Routes section; the first kind found for a pair wins.
    const routes = isDoor ? named(skill.body, names) : named(section(skill.body, 'Routes') ?? '', names)
    routes.forEach(name => link(skill.name, name, 'routes'))
    named(nextStep(skill.body) ?? '', names).forEach(name => link(skill.name, name, 'next'))
    ;[...named(skill.body, names), ...requires.filter(name => names.has(name))].forEach(name => link(skill.name, name, 'uses'))
    for (const server of servers) {
      if (skill.text.includes(`mcp__${server.name}__`) || skill.body.includes(`\`${server.name}\``)) link(skill.name, `mcp:${server.name}`, 'calls')
    }
    // The scripts belong to the folder. An Internal Skill runs the ones that it links to, and its Front Door the rest.
    if (skill.isInternal) continue
    const inside = skills.filter(one => one.isInternal && one.dir === skill.dir)
    for (const path of scriptsIn(skill.dir)) {
      const id = repoPath(root, path), users = inside.filter(one => one.body.includes(`](../scripts/${basename(path)})`))
      scripts.push({ id, path })
      for (const user of users.length ? users : [skill]) link(user.name, id, 'runs')
    }
  }
  const scriptIds = new Set(scripts.map(script => script.id))
  for (const { id, path } of scripts) {
    let text = ''
    try { text = readFileSync(path, 'utf8') } catch { continue }
    nodes.push({ id, kind: 'script', domain: ':scripts', label: id.split('/').slice(-2).join('/'), hint: /^(?:\/\/|#) (.*)$/m.exec(text)?.[1]?.trim() ?? '', path: id, warnings: [] })
    for (const match of text.matchAll(/from ['"](\.[^'"]+\.(?:tsx?|m?js))['"]/g)) {
      const target = repoPath(root, resolve(dirname(path), match[1]!))
      if (scriptIds.has(target)) link(id, target, 'imports')
    }
  }

  // The Layer rule (ADR 0008): a skill links only to its own Skill Domain and to Front Doors of lower Layers. A group
  // with no Layer has nothing to compare, so its links break nothing.
  const byId = new Map(nodes.map(node => [node.id, node]))
  for (const edge of edges) {
    const a = byId.get(edge.a), b = byId.get(edge.b)
    const from = registry?.get(a?.domain ?? '')?.layer, to = registry?.get(b?.domain ?? '')?.layer
    if (!a || !b || a.domain === b.domain || from === undefined || to === undefined) continue
    if (to >= from) edge.breaks = `Links to ${b.id} on Layer ${to}, which is not below its own Layer ${from}.`
    else if (b.kind !== 'door') edge.breaks = `Links to ${b.id}, an Internal Skill of ${b.domain}, not to the Front Door.`
    if (edge.breaks) a.warnings.push(edge.breaks)
  }

  // The groups, ids starting with a colon for the two that are not skill groups, so no folder name clashes with them.
  // One per skill group, largest first, PER_ROW to a row; with a Layer Registry, one row per Layer, the highest first,
  // then the groups it does not list. Scripts and MCP servers come last, on a row of their own.
  const sizes = new Map<string, number>()
  for (const name of group.values()) sizes.set(name, (sizes.get(name) ?? 0) + 1)
  for (const id of registry?.keys() ?? []) if (!sizes.has(id)) sizes.set(id, 0)
  const ids = [...sizes.keys()].sort((a, b) => sizes.get(b)! - sizes.get(a)! || a.localeCompare(b))
  const layerOf = (id: string) => registry?.get(id)?.layer ?? null
  const layers = [...new Set(ids.map(layerOf))].sort((a, b) => (b ?? -Infinity) - (a ?? -Infinity))
  const domains: Domain[] = ids.map((id, i) => {
    const head = nodes.find(node => node.id === id && node.kind === 'door')
    const count = sizes.get(id)!
    const domain: Domain = { id, title: id, text: head?.about ? firstSentence(head.about) : `${count} skill${count === 1 ? '' : 's'}.`, row: Math.floor(i / PER_ROW), warnings: [] }
    if (!registry) return domain
    const entry = registry.get(id)
    const also = nodes.filter(node => node.domain === id && node.kind === 'door' && node.id !== id && !node.isOld).map(node => node.label)
    return {
      ...domain, row: layers.indexOf(layerOf(id)), layer: layerOf(id), concern: entry?.concern || undefined, card: entry?.card, also: also.length ? also : undefined,
      note: count ? undefined : `No skills in this folder${entry?.status ? `, status ${entry.status}` : ''}.`,
      warnings: entry ? [] : ['Not listed in layers.yaml.'],
    }
  })
  const last = registry ? layers.length : Math.ceil(ids.length / PER_ROW)
  if (scripts.length) domains.push({ id: ':scripts', title: 'Scripts', text: 'The code the skills run.', row: last, warnings: [] })
  if (servers.length) domains.push({ id: ':tools', title: 'MCP servers', text: 'The servers the plugin declares; they are not started here.', row: last, warnings: [] })
  return { plugin, nodes, edges, domains, warnings }
}
