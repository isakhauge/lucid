// The gallery of a Mission: one plain page with every Artifact in its folder artifacts/, written from the notes there.
//
//   bun --cwd=/ gallery.ts <the full path of artifacts/>   prepare the pages, write index.html, open it, print its path
//
// It holds a page back in three ways. A rule stands first in the page, so that the browser blocks its requests. The
// gallery shows a copy of the page in a sandboxed frame, which takes over the rule of the gallery too. And tags that
// call out by themselves are taken out. This does not stop a page that is written to get out: harness/test/
// gallery-browser.test.ts holds the ways that are known, and LABEL in look.ts has to stay true to them.
//
// A version in code is never shown in a frame. It gets a link if Lucid started it and it answers when the page is written.
//
// `--cwd=/` matters: Bun runs the code that a bunfig.toml in the working folder names, and a prototype can write one.
//
// Needs Bun 1.3.8 or newer. No packages.
import { existsSync, lstatSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { basename, dirname, join, resolve } from 'node:path'
import { LABEL, MARK, page, WARNING } from './look.ts'
import { files as filesOf, isRunning, load } from './stop.ts'

const VERDICTS = ['none', 'chosen', 'rejected', 'outdated'] as const
const REACH = ['folder', 'ports', 'open'] as const
export type Version = {
  /** The file name without its ending, such as late-orders-a. */
  name: string
  title: string
  text: string
  question: string
  verdict: (typeof VERDICTS)[number]
  /** The date and the reason in the last dated line on a verdict. */
  decided: string
  why: string
  updated: string
  source: string
  /** What run.ts found that a version in code can reach. */
  reach: 'folder' | 'ports' | 'open' | 'none'
  /** What the frame shows. Undefined for a version that is running code. */
  frame?: string
  /** Where a version in code answers. Empty when it may be running and does not answer, undefined when it is not. */
  address?: string
}
export type Gallery = {
  /** The name of the Mission's folder. */
  mission: string
  questions: { question: string, versions: Version[] }[]
  aside: Version[]
  problems: string[]
}

/** What a page may do: run its own scripts and styles, and show pictures and fonts that it holds itself. */
export const RULE = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'"
/** The start of every prepared page. The rule holds only for what comes after it, so nothing may stand before it. */
export const HEAD = `<!doctype html>\n<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${RULE}">\n`

/** A page with the rule first, and without the tags that call out by themselves. Preparing it twice changes nothing. */
export function prepare(html: string): string {
  let rest = html.replace(/^\uFEFF/, '')
  while (rest.startsWith(HEAD)) rest = rest.slice(HEAD.length)
  rest = rest.replace(/^((?:\s|<!--[\s\S]*?-->)*)<!doctype[^>]*>/i, '$1').replace(/^\s*<!doctype[^>]*>/i, '')
  const drop = { element: (tag: { remove(): unknown }) => { tag.remove() } }
  return HEAD + new HTMLRewriter()
    .on('link', { element: tag => { if (!/^\s*data:/i.test(tag.getAttribute('href') ?? '')) tag.remove() } })
    .on('meta[http-equiv="refresh" i]', drop)
    .transform(rest)
}

/** In a frame, a link to a place in the same page would leave it, because its address there is the one of the gallery. */
const ANCHORS = `<script>addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(a&&!e.defaultPrevented){e.preventDefault();location.hash=a.getAttribute('href')}})</script>\n`
const framed = (prepared: string) => HEAD + ANCHORS + prepared.slice(HEAD.length)

const LINES = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/
const REASON = /^- (\d{4}-\d{2}-\d{2}): (?:Chosen|Rejected|Outdated|Open(?:ed)? again)\b(?:, because |: )?(.*)$/

/** The parts of a note, or what is wrong with it. */
function parse(text: string): Omit<Version, 'name' | 'frame'> | string {
  const top = LINES.exec(text)
  if (top === null) return 'it has no opening lines'
  const field = (name: string) => (new RegExp(`^${name}:(.*)$`, 'm').exec(top[1]!)?.[1] ?? '').trim().replace(/^(["'])(.*)\1$/, '$2')
  const question = field('question')
  if (question === '') return 'it has no question'
  const verdict = VERDICTS.find(one => one === (field('verdict') || 'none'))
  if (verdict === undefined) return `its verdict is "${field('verdict')}", not none, chosen, rejected or outdated`
  const lines = text.slice(top[0].length).split(/\r?\n/)
  const title = lines.find(line => line.startsWith('# '))?.slice(2).trim() ?? ''
  const said = lines.filter(line => !line.startsWith('# ') && !REASON.test(line)).join('\n').trim()
  const [, decided = '', why = ''] = lines.map(line => REASON.exec(line)).filter(one => one !== null).at(-1) ?? []
  return {
    decided, why: why.charAt(0).toUpperCase() + why.slice(1),
    reach: REACH.find(one => one === field('reach')) ?? 'none',
    question, verdict, title, text: said.split(/\n\s*\n/)[0]!, updated: field('updated'),
    // The path of the repo is only for the agent.
    source: field('source').replace(/^.*[\\/]([^\\/]+ at [0-9a-f]{7,40}\b)/, '$1'),
  }
}

const isPlain = (path: string) => lstatSync(path, { throwIfNoEntry: false })?.isFile() === true
/** Writes a file and keeps its time, because the order of the gallery goes by it. */
function rewrite(path: string, before: string, after: string) {
  if (before === after) return
  const { atime, mtime } = lstatSync(path)
  writeFileSync(path, after)
  utimesSync(path, atime, mtime)
}

const answers = (host: string, port: number) => new Promise<boolean>(done => {
  const socket = connect({ host, port }, () => { done(true); socket.destroy() })
  socket.on('error', () => done(false)).setTimeout(500, () => { done(false); socket.destroy() })
})
/** The address of each version in code that Lucid started and that still runs, as `address` in Version has it. */
export async function running(folder: string): Promise<Record<string, string>> {
  const names = readdirSync(folder).flatMap(file => /^\.([\w.-]+)\.run$/.exec(file)?.[1] ?? [])
  const found = await Promise.all(names.map(async (name): Promise<[string, string] | undefined> => {
    const { state: at } = filesOf(join(folder, `${name}.md`))
    try {
      const state = load(at)
      if (!isRunning(state, at)) return undefined
      if (Number.isInteger(state.port)) for (const host of ['127.0.0.1', '::1']) {
        if (await answers(host, state.port!)) return [name, `http://${host === '::1' ? 'localhost' : host}:${state.port}`]
      }
    } catch {} // Lucid cannot tell, as in a sandbox that hides the processes.
    return [name, '']
  }))
  return Object.fromEntries(found.filter(one => one !== undefined))
}

/** Everything the gallery shows. Changes no file. */
export function read(folder: string, addresses: Record<string, string> = {}): Gallery {
  const files = readdirSync(folder).filter(file => /\.(?:md|html)$/.test(file) && file !== 'index.html' && !file.startsWith('.')).sort()
  const problems: string[] = []
  const found: (Version & { at: string })[] = []
  for (const file of files) {
    const path = join(folder, file)
    const isPage = file.endsWith('.html')
    if (!isPlain(path)) { problems.push(`${file}: it is not a plain file`); continue }
    if (!/^[\w.-]+$/.test(file)) { problems.push(`${file}: its name may hold only letters, digits and hyphens`); continue }
    if (isPage) {
      if (!files.includes(file.replace(/html$/, 'md'))) problems.push(`${file}: it has no note`)
      continue
    }
    const note = parse(readFileSync(path, 'utf8'))
    if (typeof note === 'string') { problems.push(`${file}: ${note}`); continue }
    const name = file.slice(0, -3)
    const own = join(folder, `${name}.html`)
    if (existsSync(own) && !isPlain(own)) continue // Named as a problem already.
    const hasPage = isPlain(own)
    const time = Math.max(lstatSync(path).mtimeMs, hasPage ? lstatSync(own).mtimeMs : 0)
    found.push({
      name, ...note, ...(hasPage ? { frame: framed(prepare(readFileSync(own, 'utf8'))) } : addresses[name] === undefined ? {} : { address: addresses[name] }),
      at: `${/^\d{4}-\d{2}-\d{2}/.exec(note.updated)?.[0] ?? '0000-00-00'} ${String(Math.round(time)).padStart(15, '0')}`,
    })
  }
  const newest = [...found].sort((a, b) => b.at.localeCompare(a.at))
  const open = newest.filter(one => one.verdict !== 'rejected')
  const strip = ({ at: _, ...version }: Version & { at: string }): Version => version
  return {
    mission: basename(dirname(folder)),
    questions: [...new Set(open.map(one => one.question))].map(question => ({
      question, versions: found.filter(one => one.question === question && one.verdict !== 'rejected').map(strip),
    })),
    aside: newest.filter(one => one.verdict === 'rejected').map(strip),
    problems,
  }
}

/** Prepares the page of every readable note, writes the gallery and opens it. */
export function show(folder: string, open: (path: string) => void = launch, addresses: Record<string, string> = {}): { path: string, pages: number, problems: string[] } {
  if (basename(folder) !== 'artifacts') throw new Error(`${folder} is not the folder artifacts/ of a Mission`)
  if (!existsSync(join(dirname(folder), 'mission.md'))) throw new Error(`${dirname(folder)} has no mission.md, so it is not a Mission`)
  if (existsSync(join(folder, '.git'))) throw new Error(`${folder} is a checkout, not the Artifacts of a Mission`)
  const path = join(folder, 'index.html')
  if (lstatSync(path, { throwIfNoEntry: false }) && !(isPlain(path) && readFileSync(path, 'utf8').includes(MARK))) {
    throw new Error(`${path} is not a page that this script wrote, so it stays as it is`)
  }
  const found = read(folder, addresses)
  const pages = [...found.questions.flatMap(one => one.versions), ...found.aside].filter(one => one.frame !== undefined)
  for (const { name } of pages) {
    const own = join(folder, `${name}.html`), note = join(folder, `${name}.md`)
    const html = readFileSync(own, 'utf8'), text = readFileSync(note, 'utf8')
    rewrite(own, html, prepare(html))
    rewrite(note, text, text.replace(LINES, top => /^reach:/m.test(top)
      ? top.replace(/^reach:[^\r\n]*/m, 'reach: page')
      : top.replace(/(\r?\n)---(\r?\n|$)$/, '$1reach: page$1---$2')))
  }
  writeFileSync(path, page(found))
  open(path)
  return { path, pages: pages.length, problems: found.problems }
}

/** What the command prints, and the reply repeats. */
export function report({ path, pages, problems }: ReturnType<typeof show>): string[] {
  return [
    path,
    ...(pages > 0 ? [`each page: ${LABEL.page} ${WARNING}`, 'each mockup: It copies the look of the project, so small details can differ from the real page.'] : []),
    ...problems.map(problem => `not shown: ${problem}`),
  ]
}

/** Opens a file in the default browser. Without a program for that, the printed path is enough. */
function launch(path: string) {
  const command = process.platform === 'win32' ? ['cmd', '/c', 'start', '', path] : [process.platform === 'darwin' ? 'open' : 'xdg-open', path]
  try { Bun.spawn(command, { stdio: ['ignore', 'ignore', 'ignore'], windowsHide: true }).unref() } catch {}
}

if (import.meta.main) {
  const [folder, ...rest] = process.argv.slice(2)
  if (!folder || rest.length > 0) {
    console.error('usage: bun --cwd=/ gallery.ts <the full path of artifacts/>')
    process.exit(2)
  }
  try {
    const at = resolve(folder)
    for (const line of report(show(at, launch, existsSync(at) ? await running(at) : {}))) console.log(line)
  } catch (error) {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
