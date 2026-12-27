// The inventory server: a local page that maps the skills of the Lucid plugin this file is part of, with every skill,
// script and declared MCP server, read live from disk on every request. It listens on 127.0.0.1 only and writes nothing
// of the user's, only its port file in the data folder.
//
//   bun --cwd=/ browse.ts open <the full path of the data folder>   reuse the running server, or start one; open the browser if there is one; print the URL
//
// `--cwd=/` matters: Bun runs the code that a bunfig.toml in the working folder names.
//
// Needs Bun 1.3.8 or newer (Bun.markdown). No packages.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { graph, landing } from './pages.tsx'
import { frontmatter, skillDirs, suite } from './suite.ts'

const HERE = import.meta.dir
const ASSETS = join(HERE, '..', 'assets')
const APP = 'inventory'
/** The plugin this file is part of, the only one the map shows: skills/inventory-map-skills/scripts is three folders down. */
export const PLUGIN = resolve(HERE, '..', '..', '..')
/** The port file of the server for one plugin folder: one per folder, so a checkout and an installed version do not overwrite each other. */
export const portFileOf = (root: string) => `${APP}-${new Bun.CryptoHasher('sha256').update(root).digest('hex').slice(0, 12)}.json`
const IDLE_MS = 2 * 60 * 60_000

type Deps = { exit: () => void }

const html = (body: string, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8' } })
const notFound = () => new Response('Not found', { status: 404 })
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const TYPES: Record<string, string> = { css: 'text/css; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' }
/** A file of the page; the fonts and the gem are kept an hour, the rest is fetched again on every load, so an edit shows at once. */
const file = (path: string) => existsSync(path)
  ? new Response(Bun.file(path), { headers: { 'content-type': TYPES[path.split('.').pop()!] ?? 'application/octet-stream', 'cache-control': path.includes(`${sep}fonts${sep}`) || path.endsWith('.webp') ? 'max-age=3600' : 'no-cache' } })
  : notFound()

const within = (dir: string, path: string) => { const r = relative(dir, path); return r !== '' && !r.startsWith('..') && !isAbsolute(r) }

/** A file of a skill as HTML: markdown rendered without its front matter, a script as code. Null when the path is not a file inside a skill folder under the root. */
export function doc(root: string, path: string): string | null {
  const full = resolve(root, path)
  if (!within(root, full) || !skillDirs(root).some(dir => within(dir, full))) return null
  if (!existsSync(full) || !statSync(full).isFile()) return null
  const text = readFileSync(full, 'utf8')
  if (full.endsWith('.md')) return Bun.markdown.html(frontmatter(text).body, { tagFilter: true })
  return `<pre class="code"><code>${escapeHtml(text)}</code></pre>`
}

/** The server. Every request resets the idle timer; when it runs out, or on /shutdown, the port file goes and `exit` runs. */
export function serve(root: string, dataDir: string, deps: Partial<Deps> = {}) {
  const { exit } = { exit: () => process.exit(0), ...deps }
  const portFile = join(dataDir, portFileOf(root))
  let idle: ReturnType<typeof setTimeout>
  const stop = () => {
    clearTimeout(idle)
    try { if ((JSON.parse(readFileSync(portFile, 'utf8')) as { pid: number }).pid === process.pid) rmSync(portFile) } catch {}
    server.stop(true)
    exit()
  }
  const touch = () => { clearTimeout(idle); idle = setTimeout(stop, IDLE_MS) }

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      touch()
      const url = new URL(request.url)
      const path = url.pathname
      if (path === '/shutdown' && request.method === 'POST') { setTimeout(stop, 50); return new Response('bye') }
      if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 })
      if (path === '/') return html(landing(suite(root)))
      if (path === '/graph') return html(graph(suite(root).plugin.name))
      if (path === '/health') return Response.json({ app: APP, root })
      if (path === '/api/suite') return Response.json(suite(root))
      if (path === '/api/doc') {
        const body = doc(root, url.searchParams.get('path') ?? '')
        return body === null ? notFound() : html(body)
      }
      // client.ts imports search.ts by that name, so it is served under it.
      if (path === '/client.js' || path === '/search.ts') {
        const code = new Bun.Transpiler({ loader: 'ts' }).transformSync(readFileSync(join(HERE, path === '/search.ts' ? 'search.ts' : 'client.ts'), 'utf8'))
        return new Response(code, { headers: { 'content-type': 'text/javascript; charset=utf-8' } })
      }
      if (['/kit.css', '/logo.svg', '/gem.webp', '/gem-still.webp'].includes(path)) return file(join(ASSETS, path.slice(1)))
      const font = /^\/fonts\/([\w-]+\.(?:woff2|txt))$/.exec(path)
      if (font) return file(join(ASSETS, 'fonts', font[1]!))
      return notFound()
    },
  })
  mkdirSync(dataDir, { recursive: true })
  writeFileSync(portFile, JSON.stringify({ port: server.port, pid: process.pid, root }))
  touch()
  return { server, stop }
}

/** The port of a running server of this app for this root, from the port file; null for none, a dead one or another program. */
export async function live(root: string, dataDir: string): Promise<number | null> {
  try {
    const { port } = JSON.parse(readFileSync(join(dataDir, portFileOf(root)), 'utf8')) as { port: number }
    const answer = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) })
    const body = await answer.json() as { app?: string, root?: string }
    return body.app === APP && body.root === root ? port : null
  } catch { return null }
}

/** Opens a URL in the default browser. A server, a container or a minimal Linux may have no program for that: Bun.spawn
 *  then throws, and the URL that the command prints is enough. */
function launch(url: string) {
  const command = process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : [process.platform === 'darwin' ? 'open' : 'xdg-open', url]
  try { Bun.spawn(command, { stdio: ['ignore', 'ignore', 'ignore'], windowsHide: true }).unref() } catch {}
}

/** Reuses the running server or starts one in the background, then opens the landing page. */
export async function open(root: string, dataDir: string, browser: (url: string) => void = launch): Promise<string> {
  let port = await live(root, dataDir)
  if (!port) {
    Bun.spawn([process.execPath, '--cwd=/', join(HERE, 'browse.ts'), 'serve', root, dataDir], { stdio: ['ignore', 'ignore', 'ignore'], detached: true, windowsHide: true }).unref()
    for (const until = Date.now() + 5000; !port && Date.now() < until;) {
      await Bun.sleep(100)
      port = await live(root, dataDir)
    }
    if (!port) throw new Error(`the ${APP} server did not start within 5 seconds`)
  }
  const url = `http://127.0.0.1:${port}/`
  browser(url)
  return url
}

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2)
  if (command === 'open' && rest.length === 1 && rest[0]) console.log(await open(PLUGIN, resolve(rest[0])))
  // The server itself, as open starts it.
  else if (command === 'serve' && rest.length === 2) {
    const { stop } = serve(rest[0]!, rest[1]!)
    process.on('SIGINT', stop)
    process.on('SIGTERM', stop)
  }
  else {
    console.error('usage: bun --cwd=/ browse.ts open <the full path of the data folder>')
    process.exit(2)
  }
}
