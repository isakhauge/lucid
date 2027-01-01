/** @jsxRuntime classic */
/** @jsx h */
/** @jsxFrag Fragment */
// The two pages of the inventory map as HTML strings, written as JSX: h() builds the string and escapes every text and
// attribute value. The landing page is all here; the graph page is its frame, which client.ts fills in.
import { firstSentence, type Domain as Group, type Node, type suite } from './suite.ts'

export class Html {
  constructor(readonly html: string) {}
  toString() { return this.html }
}
type Child = Html | string | number | boolean | null | undefined | Child[]
type Props = Record<string, unknown> & { children?: Child }
type Component = (props: Props) => Html

declare global {
  namespace JSX {
    type Element = Html
    interface IntrinsicElements { [tag: string]: Record<string, unknown> }
    interface ElementChildrenAttribute { children: {} }
  }
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const escape = (text: string) => text.replace(/[&<>"']/g, c => ESC[c]!)
/** Markup that is already HTML, such as an SVG path's icon. */
export const raw = (html: string) => new Html(html)
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

const render = (child: Child): string =>
  child instanceof Html ? child.html : Array.isArray(child) ? child.map(render).join('')
    : child === null || child === undefined || typeof child === 'boolean' ? '' : escape(String(child))

export function h(tag: string | Component, props: Props | null, ...children: Child[]): Html {
  if (typeof tag === 'function') return tag({ ...props, children })
  const attrs = Object.entries(props ?? {}).map(([name, value]) => {
    if (value === false || value === null || value === undefined) return ''
    const key = name === 'className' ? 'class' : name === 'htmlFor' ? 'for' : name
    return value === true ? ` ${key}` : ` ${key}="${escape(String(value))}"`
  }).join('')
  return new Html(VOID.has(tag) ? `<${tag}${attrs}>` : `<${tag}${attrs}>${render(children)}</${tag}>`)
}
export const Fragment = (props: Props) => new Html(render(props.children))

const Icon = ({ d, className = '' }: { d: string, className?: string }) =>
  raw(`<svg class="ico ${escape(className)}" viewBox="0 0 24 24" aria-hidden="true"><path d="${escape(d)}"/></svg>`)
const ICON = {
  search: 'M21 21l-4.3-4.3M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0',
  moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9',
  sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
  help: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  move: 'M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20',
  zoom: 'M21 21l-4.3-4.3M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M11 8v6M8 11h6',
  enter: 'M20 4v7a4 4 0 0 1-4 4H4M9 10l-5 5 5 5',
}

// Before the first paint: the stored theme. Then what the bar's buttons call on both pages.
const HEAD_SCRIPT = `const t=localStorage.getItem('sb-theme');if(t)document.documentElement.dataset.theme=t;
function theme(){const r=document.documentElement,n=(r.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark'?'light':'dark';r.dataset.theme=n;localStorage.setItem('sb-theme',n)}
function stopServer(){if(!confirm('Stop the inventory server?'))return;fetch('/shutdown',{method:'POST'}).finally(()=>{document.body.className='';document.body.innerHTML='<p class="stopped">The server has stopped. You can close this tab.</p>'})}`

export function Page({ title, bodyClass, children }: Props & { title: string, bodyClass?: string }) {
  return raw('<!doctype html>' + (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{title}</title>
        <link rel="icon" href="/logo.svg" />
        <link rel="stylesheet" href="/kit.css" />
        <script>{raw(HEAD_SCRIPT)}</script>
      </head>
      <body className={bodyClass}>{children}</body>
    </html>
  ).html)
}

export function Bar({ name, graph = false }: { name: string, graph?: boolean }) {
  return (
    <header className="k-bar">
      <div className="z"><a className="k-brand" href="/" aria-label={name}><img src="/gem-still.webp" alt="" /><b>{name}</b></a></div>
      <div className="k-field">
        <label htmlFor="q"><Icon d={ICON.search} /></label>
        <input id="q" type="text" placeholder="Search skills, scripts and tools" aria-label="Search" autocomplete="off"
          {...graph ? { role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'ql' } : {}} />
        <span className="kbd" aria-hidden="true">Ctrl K</span>
        {graph && <div id="qr" className="qr" hidden><div id="ql" role="listbox" aria-label="Search results"></div><p id="qn" className="qr-none">Nothing matches.</p></div>}
        {graph && <span id="qs" className="vh" role="status"></span>}
      </div>
      <button type="button" className="k-ib" onclick="theme()" aria-label="Switch between light and dark" title="Light or dark">
        <Icon d={ICON.moon} className="moon" /><Icon d={ICON.sun} className="sun" />
      </button>
      {graph && <button type="button" className="k-ib" onclick="guide(true)" aria-label="How to navigate the map" title="How to navigate, ?"><Icon d={ICON.help} /></button>}
      <div className="z r"><button type="button" className="k-sec" onclick="stopServer()">Stop server</button></div>
    </header>
  )
}

// The veil lifts once the fonts are in, so the page never shows in the fallback font first; after 3 seconds at most.
// Enter in the search field opens the graph with the query; Ctrl+K focuses the field.
const LANDING_SCRIPT = `const veil=document.getElementById('veil'),lift=()=>{veil.classList.add('out');setTimeout(()=>veil.remove(),300)};
Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,3000))]).then(lift);
document.getElementById('q').addEventListener('keydown',e=>{const v=e.target.value.trim();if(e.key==='Enter'&&v)location.href='/graph?q='+encodeURIComponent(v)});
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();document.getElementById('q').focus()}});`

/** Lucid's tagline, part of the wordmark here and in the README's wordmark SVGs. */
export const TAGLINE = 'Dream beyond the horizon'

/** The spinning gem, or the still one when the user asks for less motion; client.ts writes the same markup. */
export const Gem = () => (
  <picture><source srcset="/gem-still.webp" media="(prefers-reduced-motion: reduce)" /><img className="k-gem" src="/gem.webp" alt="" /></picture>
)

export function Hero({ name, description, counts }: { name: string, description: string, counts: string }) {
  // A description of several sentences opens with a tagline: that one stands on its own line, the rest below it.
  const first = firstSentence(description), rest = description.slice(first.length).trim()
  return (
    <div className="d-hero">
      <Gem />
      <h1>{name}</h1>
      <p className="tag">{TAGLINE}</p>
      {description && <p className="lead">{rest ? <b>{first}</b> : first}{rest && ` ${rest}`}</p>}
      <a className="k-pri" href="/graph">Open the skill graph</a>
      <p className="e-count">{counts}</p>
    </div>
  )
}

/** What a skill says of itself: its card, which is written for users, or else its description, without its first sentence
 *  when the group above it already says that. */
export const said = (skill: Node, group: Group) => {
  if (skill.card) return skill.card
  const about = skill.about ?? skill.hint
  return about.startsWith(group.text) ? about.slice(group.text.length).trim() : about
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** The name a user starts a skill by. */
const command = (skill: Node) => skill.label

/** One group: its name and size on the left; the commands that start it, each with what it gives the user, and its helpers (Internal Skills) folded away, since a user cannot start those and they do not count as skills. */
export function Domain({ group, skills }: { group: Group, skills: Node[] }) {
  const typed = skills.filter(node => node.kind !== 'internal' && !node.isOld)
  const internal = skills.filter(node => node.kind === 'internal')
  return (
    <section className="e-dom">
      <div className="e-l"><h2>{group.title}</h2><p className="e-say">{plural(skills.length - internal.length, 'skill')}</p></div>
      <div className="e-r">
        {!group.card && <p className="e-more">{group.text}</p>}
        {typed.length > 0 && <dl className="e-doors">{typed.map(skill => (
          <div><dt><a href={`/graph#/skill/${encodeURIComponent(skill.id)}`}>{command(skill)}</a></dt>{said(skill, group) && <dd>{said(skill, group)}</dd>}</div>
        ))}</dl>}
        {internal.length > 0 && <details className="e-base"><summary>{plural(internal.length, 'helper')}</summary><p>{internal.map(node => <span>{node.label}</span>)}</p></details>}
      </div>
    </section>
  )
}

export function landing({ plugin, nodes, domains }: ReturnType<typeof suite>): string {
  const skills = nodes.filter(node => node.kind === 'door' || node.kind === 'typed' || node.kind === 'internal')
  const count = (kind: Node['kind']) => nodes.filter(node => node.kind === kind).length
  // The one that helps to choose first, then the largest, whatever rows the graph puts them on; a registered group with no skills is only on the graph.
  const size = (group: Group) => skills.filter(node => node.domain === group.id).length
  const groups = domains.filter(group => !group.id.startsWith(':') && size(group)).sort((a, b) => Number(b.id === 'ask') - Number(a.id === 'ask') || size(b) - size(a) || a.id.localeCompare(b.id))
  const counts = [plural(skills.length - count('internal'), 'skill'), count('internal') > 0 && plural(count('internal'), 'helper'), plural(count('script'), 'script'), count('server') > 0 && plural(count('server'), 'MCP server')].filter(Boolean).join(' · ')
  const byName = (a: Node, b: Node) => Number(b.id === b.domain) - Number(a.id === a.domain) || Number(b.kind === 'door') - Number(a.kind === 'door') || a.label.localeCompare(b.label)
  return String(
    <Page title={plugin.name}>
      <Bar name={plugin.name} />
      <div id="veil" className="k-veil"><Loading text="Reading skills from disk" /></div>
      <main className="e">
        <Hero name={plugin.name} description={plugin.description} counts={counts} />
        <p className="e-kicker">How it is organized</p>
        {groups.length
          ? groups.map(group => <Domain group={group} skills={skills.filter(node => node.domain === group.id).sort(byName)} />)
          : <p className="e-empty">No SKILL.md was found in this folder.</p>}
      </main>
      <script>{raw(LANDING_SCRIPT)}</script>
    </Page>,
  )
}

/** The gem spinning, with its caption below, where content will come; client.ts writes the same markup. */
export const Loading = ({ text, className = '' }: { text: string, className?: string }) =>
  <div className={`k-loading ${className}`.trim()} role="status"><Gem />{text}</div>

export function Guide() {
  return (
    <dialog id="guide" className="g-wrap" aria-label="How to navigate the map">
      <div className="g">
        <div className="g-row"><span className="tile"><Icon d={ICON.move} /></span><span><b>Move</b><small>Drag</small></span></div>
        <div className="g-row"><span className="tile"><Icon d={ICON.zoom} /></span><span><b>Zoom</b><small><span className="kbd">Ctrl</span> + scroll, in for every skill</small></span></div>
        <div className="g-row"><span className="tile"><span className="kbd">Esc</span></span><span><b>Clear</b><small>Show all</small></span></div>
        <div className="g-foot">
          <label className="cap"><input type="checkbox" id="gno" /> Don't show again</label>
          <button type="button" className="g-go" aria-label="Close the guide, Enter" title="Enter"><Icon d={ICON.enter} /></button>
        </div>
      </div>
    </dialog>
  )
}

export function graph(name: string): string {
  return String(
    <Page title={`${name}: graph`} bodyClass="graph">
      <Bar name={name} graph />
      <main>
        <h1 className="vh">{name}: skill graph</h1>
        <div id="app" className="app none"><Loading text="Reading skills from disk" /></div>
      </main>
      <Guide />
      <script type="module" src="/client.js"></script>
    </Page>,
  )
}
