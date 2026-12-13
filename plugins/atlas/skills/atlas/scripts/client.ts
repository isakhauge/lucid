/// <reference lib="dom" />
// The graph page in the browser: draws the map from /api/suite, and runs the links, the details panel, search, the
// guide, pan and zoom, and the panel's resize. browse.ts serves it as JavaScript through Bun.Transpiler.
export {}

type Kind = 'door' | 'typed' | 'internal' | 'script' | 'server'
type Node = { id: string, kind: Kind, domain: string, label: string, hint: string, path?: string, files?: string[], takes?: string, intent?: string, warnings: string[], about?: string, fields?: [string, string[]][] }
type Edge = { a: string, b: string, k: 'routes' | 'next' | 'uses' | 'runs' | 'calls' | 'imports' }
type Domain = { id: string, title: string, text: string, row: number, warnings: string[] }
type Box = { d: Domain, x: number, y: number, w: number, h: number }

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const esc = (text: unknown) => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const ICON: Record<Kind, string> = {
  door: 'M3 21h18M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M14 12h.01',
  typed: 'M4 17l6-6-6-6M12 19h8',
  internal: 'M12 2l9 5v10l-9 5-9-5V7z',
  script: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2zM14 2v6h6M10 13l-2 2 2 2M14 13l2 2-2 2',
  server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01',
}
const KIND: Record<Kind, string> = { door: 'front door', typed: 'user-invocable', internal: 'internal', script: 'script', server: 'MCP server' }
/** Card families: a group's front door is the black "answer" card; scripts are code cards and MCP servers data cards. */
const FAMILY: Record<Kind, string> = { door: 'answer', typed: '', internal: '', script: 'code', server: 'data' }
const REL: Record<Edge['k'], [string, string]> = { routes: ['routes to', 'routed from'], next: ['offers next', 'offered by'], uses: ['uses', 'used by'], runs: ['runs', 'run by'], calls: ['calls', 'called by'], imports: ['imports', 'imported by'] }
/** The markup of Loading in pages.tsx. */
const loading = (text: string) => `<div class="k-loading sm" role="status"><img class="k-pulse" src="/logo.svg" alt="">${esc(text)}</div>`
const glyph = (d: string) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ico = (kind: Kind) => glyph(ICON[kind])
const COPY = 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2', DONE = 'M20 6 9 17l-5-5'

let nodes: Node[] = [], edges: Edge[] = [], N: Record<string, Node> = {}, D: Record<string, Domain> = {}, domains: Domain[] = []
let sel: string | null = null, tab = 0

// ---------- selection ----------
const hashId = () => decodeURIComponent(/#\/skill\/(.+)/.exec(location.hash)?.[1] ?? '') || null
const linksOf = (id: string | null) => ({ out: edges.filter(e => e.a === id), inn: edges.filter(e => e.b === id) })
function pick(id: string) {
  if (!N[id]) return
  sel = id; tab = 0
  history.replaceState(null, '', `${location.pathname}${location.search}#/skill/${encodeURIComponent(id)}`)
  render()
}
/** No selection: every card shows, no links, no panel. */
function clearSel() {
  if (!sel) return
  sel = null; tab = 0
  history.replaceState(null, '', location.pathname + location.search)
  render()
}

// ---------- the map ----------
const W = 280, H = 60, G = 36, PAD = 20, GAP = 80, OUTER = 30
const view = { x: 0, y: 0, k: 0.7, fitted: false }
let P: Record<string, { x: number, y: number }> = {}, world = { w: 0, h: 0 }

const header = (d: Domain) => `<div class="gh"><h2>${esc(d.title)}</h2><p>${esc(d.text)}</p>${d.warnings.map(w => `<span class="chip warn">${esc(w)}</span>`).join('')}</div>`
/** The group header's real height at the group's width, measured, so wrapped text never runs into the cards. */
function headerHeight(d: Domain, w: number) {
  const probe = document.createElement('div')
  probe.className = 'k-glass'
  probe.style.cssText = `position:absolute;visibility:hidden;left:-9999px;top:0;padding:${PAD}px;width:${w}px`
  probe.innerHTML = header(d)
  document.body.appendChild(probe)
  const h = (probe.firstElementChild as HTMLElement).offsetHeight
  probe.remove()
  return h
}
function layout(): Box[] {
  P = {}
  const boxes: Box[] = []
  const rows = [...new Set(domains.map(d => d.row))].sort((a, b) => a - b)
  let y = OUTER, right = 0
  for (const row of rows) {
    let x = OUTER, tallest = 0
    for (const d of domains.filter(one => one.row === row)) {
      const members = nodes.filter(n => n.domain === d.id).sort((a, b) => Number(b.kind === 'door') - Number(a.kind === 'door') || a.label.localeCompare(b.label))
      const cols = Math.min(3, Math.max(1, Math.ceil(members.length / 6)))
      const w = PAD * 2 + cols * (W + G) - G, top = PAD + headerHeight(d, w) + 48
      // Front doors get their own line at the top of the group; the rest start on the next line, 12 px further down.
      const doors = members.filter(n => n.kind === 'door'), rest = members.filter(n => n.kind !== 'door'), doorRows = Math.ceil(doors.length / cols)
      doors.forEach((n, i) => P[n.id] = { x: x + PAD + (i % cols) * (W + G), y: y + top + Math.floor(i / cols) * (H + G) })
      rest.forEach((n, i) => P[n.id] = { x: x + PAD + (i % cols) * (W + G), y: y + top + (doorRows + Math.floor(i / cols)) * (H + G) + (doorRows ? 12 : 0) })
      const lines = doorRows + Math.ceil(rest.length / cols)
      const h = top + Math.max(0, lines * (H + G) - G) + (doorRows && rest.length ? 12 : 0) + PAD
      boxes.push({ d, x, y, w, h })
      x += w + GAP; tallest = Math.max(tallest, h); right = Math.max(right, x)
    }
    y += tallest + GAP
  }
  world = { w: right - GAP + OUTER, h: y - GAP + OUTER }
  return boxes
}

/** A cubic curve from the edge of one card to the edge of the other. */
function curve(a: string, b: string) {
  const p = P[a]!, q = P[b]!, x1 = p.x + W / 2, y1 = p.y + H / 2, x2 = q.x + W / 2, y2 = q.y + H / 2
  if (Math.abs(y2 - y1) > H) {
    const s = y2 > y1 ? 1 : -1, my = (y1 + y2) / 2
    return `M${x1},${y1 + s * H / 2} C${x1},${my} ${x2},${my} ${x2},${y2 - s * H / 2}`
  }
  const s = x2 > x1 ? 1 : -1, mx = (x1 + x2) / 2
  return `M${x1 + s * W / 2},${y1} C${mx},${y1} ${mx},${y2} ${x2 - s * W / 2},${y2}`
}
/** Arrowheads in user space, so their size does not follow the stroke; one per direction, in its colour. */
const markers = (prefix: string) => `<defs>${['out', 'in'].map(k => `<marker id="${prefix}-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto"><path class="mk-${k}" d="M0,1L9,5L0,9z"/></marker>`).join('')}</defs>`
const sample = (k: string) => `<svg class="ln" viewBox="0 0 36 10">${markers('lg')}<path class="e-ln ${k}" d="M1,5H30" marker-end="url(#lg-${k})"/></svg>`

function card(n: Node, lit: Set<string>) {
  const p = P[n.id]!
  const classes = ['node', FAMILY[n.kind], lit.has(n.id) || n.kind === 'door' ? '' : 'dim', n.id === sel ? 'sel' : ''].filter(Boolean).join(' ')
  const warn = n.warnings.length ? `<span class="warn" title="${esc(n.warnings.join('\n'))}">!</span>` : ''
  return `<button type="button" class="${classes}" style="left:${p.x}px;top:${p.y}px" data-id="${esc(n.id)}" title="${esc(n.hint)}"><span class="tile">${ico(n.kind)}</span><span class="nm"><span>${esc(n.label)}</span><small>${KIND[n.kind]}</small></span>${warn}</button>`
}

function render() {
  const boxes = layout(), { out, inn } = linksOf(sel)
  const lit = new Set(sel ? [sel, ...out.map(e => e.b), ...inn.map(e => e.a)] : nodes.map(n => n.id))
  const app = $('#app')
  app.className = sel ? 'app' : 'app none'
  app.innerHTML = `<div class="vp" id="vp"><div class="world" id="world">${
    boxes.map(b => `<div class="k-glass" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px">${header(b.d)}</div>`).join('')
  }<svg id="edges">${markers('ar')}${
    out.map(e => `<path class="e-ln out" d="${curve(e.a, e.b)}" marker-end="url(#ar-out)"/>`).join('')
  }${inn.map(e => `<path class="e-ln in" d="${curve(e.a, e.b)}" marker-end="url(#ar-in)"/>`).join('')}</svg>${
    nodes.map(n => card(n, lit)).join('')
  }</div>${sel ? '<div class="clear"><button type="button" class="k-sec mono" data-clear aria-label="Clear the selection" title="Clear the selection, Esc">Esc</button></div>' : ''}<div class="zoom"><button type="button" class="k-sec" data-zoom="out" aria-label="Zoom out">−</button><button type="button" class="k-sec" data-zoom="in" aria-label="Zoom in">+</button><button type="button" class="k-sec" data-zoom="fit" title="Reset the zoom to show the whole map">Reset</button></div><div class="legend k-card cap">${
    (Object.keys(KIND) as Kind[]).map(k => `<span${FAMILY[k] === 'code' || FAMILY[k] === 'data' ? ' class="mono"' : ''}>${ico(k)}${KIND[k]}</span>`).join('')
  }<span>${sample('out')}goes out</span><span>${sample('in')}comes in</span></div></div>${sel ? panel(N[sel]!) : ''}`
  if (sel) {
    app.style.setProperty('--pw', `${Number(localStorage.getItem('sb-pw')) || 840}px`)
    app.insertAdjacentHTML('beforeend', '<div class="rz" id="rz" role="separator" aria-orientation="vertical" aria-label="Resize the details panel" title="Drag to resize, double-click to reset"><span class="grip"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01"/></svg></span></div>')
    resizer()
    pin()
  }
  if (!view.fitted) { view.fitted = true; fit() } else apply()
  panAndZoom()
  if (sel) renderDoc()
}

// ---------- pan and zoom ----------
function apply() {
  const w = document.getElementById('world'), vp = document.getElementById('vp')
  if (!w || !vp) return
  w.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`
  vp.style.backgroundSize = `${20 * view.k}px ${20 * view.k}px`
  vp.style.backgroundImage = `radial-gradient(var(--k-dot) ${view.k}px,transparent ${1.5 * view.k}px)`
  vp.style.backgroundPosition = `${view.x}px ${view.y}px`
}
function fit() {
  halt()
  const r = $('#vp').getBoundingClientRect()
  view.k = Math.max(0.2, Math.min(2, Math.min(r.width / world.w, r.height / world.h) * 0.96))
  view.x = (r.width - world.w * view.k) / 2
  view.y = (r.height - world.h * view.k) / 2
  apply()
}
/** Zooms by `f` around a point of the map's frame, its centre when none is given. */
function zoom(f: number, cx?: number, cy?: number) {
  halt()
  const r = $('#vp').getBoundingClientRect()
  const x = cx ?? r.width / 2, y = cy ?? r.height / 2, k = Math.max(0.2, Math.min(2, view.k * f))
  view.x = x - (x - view.x) * k / view.k
  view.y = y - (y - view.y) * k / view.k
  view.k = k
  apply()
}
/** The zoom a jump to a card lands on: cards at their real size. */
const FOCUS = 1
let gliding = 0
const halt = () => { cancelAnimationFrame(gliding); document.getElementById('world')?.style.removeProperty('will-change') }
/** Moves the view to `to` in about 300 ms, the point in the middle of the frame going straight to where it ends; at
 *  once with `now`, or when the user asks for less motion. Another move, or the user's own pan or zoom, ends it.
 *  While it runs the map is one layer the browser moves and scales as a picture, instead of painting 200 cards for
 *  each frame; it is painted sharp again at the end. */
function glide(to: { x: number, y: number, k: number }, now = false) {
  halt()
  if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(view, to); apply(); return }
  const r = $('#vp').getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, start = performance.now()
  const a = { x: (cx - view.x) / view.k, y: (cy - view.y) / view.k, k: view.k }, b = { x: (cx - to.x) / to.k, y: (cy - to.y) / to.k, k: to.k }
  const step = (time: number) => {
    const t = Math.min(1, (time - start) / 300), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
    view.k = a.k * (b.k / a.k) ** e
    view.x = cx - (a.x + (b.x - a.x) * e) * view.k
    view.y = cy - (a.y + (b.y - a.y) * e) * view.k
    apply()
    if (t < 1) gliding = requestAnimationFrame(step)
    else halt()
  }
  $('#world').style.willChange = 'transform'
  gliding = requestAnimationFrame(step)
}
/** A jump to a card, from a link, the search or the address: the card in the middle of the frame, at FOCUS. */
function jump(id: string, now = false) {
  const r = $('#vp').getBoundingClientRect(), p = P[id]
  if (p) glide({ x: r.width / 2 - (p.x + W / 2) * FOCUS, y: r.height / 2 - (p.y + H / 2) * FOCUS, k: FOCUS }, now)
}
/** A card clicked in the map stays where it is, unless the frame cuts it off or the panel that opens covers it: then
 *  it comes just inside the frame, at the same zoom. */
function reveal(id: string) {
  const r = $('#vp').getBoundingClientRect(), p = P[id], edge = 24
  if (!p) return
  const into = (at: number, size: number, room: number) => at < edge || size > room - 2 * edge ? edge - at : at + size > room - edge ? room - edge - size - at : 0
  const dx = into(view.x + p.x * view.k, W * view.k, r.width), dy = into(view.y + p.y * view.k, H * view.k, r.height)
  if (dx || dy) glide({ x: view.x + dx, y: view.y + dy, k: view.k })
}
function panAndZoom() {
  const vp = $('#vp')
  let from: { x: number, y: number } | null = null, moved = 0
  vp.onpointerdown = e => { if ((e.target as Element).closest('.zoom,.clear,.legend')) return; halt(); from = { x: e.clientX, y: e.clientY }; moved = 0 }
  vp.onpointermove = e => {
    if (!from) return
    moved += Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y)
    view.x += e.clientX - from.x; view.y += e.clientY - from.y
    from = { x: e.clientX, y: e.clientY }
    if (moved > 4) vp.classList.add('drag')
    apply()
  }
  vp.onpointerup = vp.onpointerleave = () => { from = null; setTimeout(() => vp.classList.remove('drag'), 0) }
  vp.onclick = e => {
    const target = e.target as Element
    const z = target.closest<HTMLElement>('[data-zoom]')
    if (z) { const how = z.dataset.zoom; how === 'fit' ? fit() : zoom(how === 'in' ? 1.2 : 1 / 1.2); return }
    if (target.closest('[data-clear]')) { clearSel(); return }
    if (moved > 4) return
    const hit = target.closest<HTMLElement>('[data-id]')
    if (hit) { pick(hit.dataset.id!); reveal(hit.dataset.id!) }
    else if (!target.closest('.legend')) clearSel()
  }
  vp.onwheel = e => {
    e.preventDefault()
    halt()
    const r = vp.getBoundingClientRect()
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top)
    // Shift turns a vertical wheel horizontal; some browsers swap the deltas themselves, so only a pure vertical one is turned.
    else if (e.shiftKey && !e.deltaX) { view.x -= e.deltaY; apply() }
    else { view.x -= e.deltaX; view.y -= e.deltaY; apply() }
  }
}

// ---------- the details panel ----------
// The parsed metadata sits in a tinted band above the file (kind and domain over the name, then the intent and the description, then
// the other fields as a card of rows) and a footer of links below it, in small UI type; the file's tabs sit on the
// band's edge, and the file under them is the reading zone, in large type at a reading measure. The name and the tabs
// stay at the panel's top while the rest scrolls, so the band's parts are the panel's own children.
function panel(n: Node) {
  const d = D[n.domain]
  const rows: [string, string[]][] = [['Takes', n.takes ? [n.takes] : []], ...n.fields ?? []]
  const list = rows.filter(([, values]) => values.length).map(([label, values]) =>
    `<dt>${esc(label)}</dt><dd>${values.map(value => `<span>${esc(value)}</span>`).join('')}</dd>`).join('')
  const lead = n.about ?? (n.kind === 'script' ? n.hint : '')
  const warnings = n.warnings.length ? `<ul class="warns">${n.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''
  const over = `<div class="p-band p-over">${ico(n.kind)}<span>${esc(KIND[n.kind])}</span>${d ? `<i aria-hidden="true"></i><span>${esc(d.title)}</span>` : ''}</div>`
  return `<aside class="panel">${over}<div class="p-band p-name" id="p-name"><h2>${esc(n.label)}</h2><button type="button" class="k-ib" data-copy="${esc(n.label)}" aria-label="Copy the name" title="Copy the name">${glyph(COPY)}</button></div><div class="p-band p-meta">${n.intent ? `<p class="intent">${esc(n.intent)}</p>` : ''}${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${list ? `<dl class="kv">${list}</dl>` : ''}${warnings}</div><div class="p-band p-bar" id="p-bar"><div id="tabs" class="tabs"></div></div><div id="doc" class="doc"></div>${linkList(n.id)}</aside>`
}
/** Puts the name on the clipboard and shows a tick on the button for a moment; where the browser refuses, the name
 *  is selected instead, ready for Ctrl+C. */
async function copyName(button: HTMLElement) {
  try { await navigator.clipboard.writeText(button.dataset.copy!) } catch { getSelection()?.selectAllChildren($('#p-name h2')); return }
  button.innerHTML = glyph(DONE); button.classList.add('ok'); button.setAttribute('aria-label', 'Copied')
  setTimeout(() => { button.innerHTML = glyph(COPY); button.classList.remove('ok'); button.setAttribute('aria-label', 'Copy the name') }, 1500)
}
/** Tells the tabs how tall the name above them is, so they stop under it, also when the panel's width wraps the name.
 *  The tabs scroll sideways when they do not fit, by the wheel too. */
function pin() {
  const name = $('#p-name'), aside = $('.panel'), tabs = $('#tabs')
  const watch = new ResizeObserver(() => { aside.style.setProperty('--th', `${name.offsetHeight}px`); tabEdges() })
  watch.observe(name); watch.observe(tabs)
  tabs.onscroll = tabEdges
  tabs.onwheel = e => {
    if (e.shiftKey || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || tabs.scrollWidth <= tabs.clientWidth) return
    e.preventDefault()
    tabs.scrollLeft += e.deltaY
  }
}
/** Marks the sides of the tabs where more of them wait, for the fade. */
function tabEdges() {
  // The observer can fire once more after the panel closes, when there are no tabs.
  const tabs = document.getElementById('tabs')
  if (!tabs) return
  tabs.classList.toggle('l', tabs.scrollLeft > 1)
  tabs.classList.toggle('r', tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 1)
}
/** Brings the chosen tab into view, clear of the fades. */
function showTab() {
  const tabs = $('#tabs'), on = tabs.querySelector<HTMLElement>('.on')
  if (on) {
    const left = on.offsetLeft - tabs.offsetLeft
    tabs.scrollLeft = Math.min(left - 56, Math.max(tabs.scrollLeft, left + on.offsetWidth + 56 - tabs.clientWidth))
  }
  tabEdges()
}
/** A file scrolled under the name and the tabs comes back to their edge, so another tab starts at its top. */
function docTop() {
  const over = $('#p-bar').getBoundingClientRect().bottom - $('#doc').getBoundingClientRect().top
  if (over > 0) $('.panel').scrollTop -= over
}
function linkList(id: string) {
  const { out, inn } = linksOf(id)
  // Each direction is a card of rows as the header's fields are, named as the legend names the lines.
  const group = (title: string, list: Edge[], outgoing: boolean) => {
    const rows = (Object.keys(REL) as Edge['k'][]).map(k => {
      const ids = list.filter(e => e.k === k).map(e => outgoing ? e.b : e.a).filter(other => N[other])
      return ids.length ? `<dt>${REL[k][outgoing ? 0 : 1]}<span>${ids.length}</span></dt><dd>${ids.map(other => `<span class="chip" data-id="${esc(other)}">${ico(N[other]!.kind)}${esc(N[other]!.label)}</span>`).join('')}</dd>` : ''
    }).join('')
    return rows ? `<section><h3>${title}</h3><dl class="kv">${rows}</dl></section>` : ''
  }
  const groups = `${group('Goes out', out, true)}${group('Comes in', inn, false)}`
  return groups ? `<footer class="links">${groups}</footer>` : ''
}
const tabsOf = (n: Node) => [n.path, ...n.files ?? []].filter((path): path is string => !!path)
async function renderDoc() {
  const n = sel ? N[sel] : undefined, box = document.getElementById('doc')
  if (!n || !box) return
  const tabs = tabsOf(n)
  docTop()
  const base = n.path?.replace(/[^/]*$/, '') ?? ''
  $('#tabs').innerHTML = tabs.map((path, i) => `<button type="button" data-tab="${i}" class="${i === tab ? 'on' : ''}">${esc(base && path.startsWith(base) ? path.slice(base.length) : path)}</button>`).join('')
  showTab()
  if (n.kind === 'server') {
    box.innerHTML = `<p>Starts with <code>${esc(n.hint)}</code>. The page lists the server as the plugin declares it, and does not start it.</p>`
    return
  }
  const path = tabs[tab]
  if (!path) return
  box.innerHTML = loading('Reading skills from disk')
  const shown = () => sel === n.id && tabsOf(n)[tab] === path
  const body = await fetch(`/api/doc?path=${encodeURIComponent(path)}`).then(answer => answer.ok ? answer.text() : null, () => null)
  if (shown()) box.innerHTML = body ?? '<p class="note">This file could not be read.</p>'
}
/** The panel's resize handle: drag its left edge; the width is kept between visits, and a double-click resets it. */
function resizer() {
  const rz = $('#rz'), app = $('#app')
  rz.onpointerdown = e => { rz.setPointerCapture(e.pointerId); rz.classList.add('on'); document.body.style.cursor = 'col-resize' }
  rz.onpointermove = e => {
    if (!rz.classList.contains('on')) return
    const r = app.getBoundingClientRect()
    app.style.setProperty('--pw', `${Math.round(Math.max(360, Math.min(r.width - 320, r.right - e.clientX)))}px`)
  }
  rz.onpointerup = () => { rz.classList.remove('on'); document.body.style.cursor = ''; localStorage.setItem('sb-pw', String(parseInt(app.style.getPropertyValue('--pw')))) }
  rz.ondblclick = () => { app.style.setProperty('--pw', '840px'); localStorage.removeItem('sb-pw') }
}
document.addEventListener('click', e => {
  const target = e.target as Element
  const t = target.closest<HTMLElement>('[data-tab]')
  if (t) { tab = Number(t.dataset.tab); renderDoc(); return }
  const copy = target.closest<HTMLElement>('[data-copy]')
  if (copy) { copyName(copy); return }
  const chip = target.closest<HTMLElement>('.panel [data-id]')
  if (chip) { pick(chip.dataset.id!); jump(chip.dataset.id!); return }
  // A relative link in a document opens its tab, or the part it names, instead of leaving the page.
  const a = target.closest<HTMLAnchorElement>('.doc a[href]'), n = sel ? N[sel] : undefined
  const href = a?.getAttribute('href')
  if (!a || !n || !href || /^[a-z]+:|^#/i.test(href)) return
  e.preventDefault()
  const tabs = tabsOf(n), from = tabs[tab] ?? n.path ?? ''
  const path = new URL(href.split('#')[0]!, `http://x/${from}`).pathname.slice(1)
  const index = tabs.indexOf(path)
  if (index >= 0) { tab = index; renderDoc(); return }
  const other = nodes.find(one => one.path === path) ?? N[/([\w.-]+)\/SKILL\.md$/.exec(path)?.[1] ?? '']
  if (other) { pick(other.id); jump(other.id) }
})

// ---------- search: up to 8 matches under the field; arrows move, Enter opens, Esc closes ----------
let found: Node[] = [], at = 0
const field = $<HTMLInputElement>('#q'), list = $('#qr')
function search() {
  const q = field.value.trim().toLowerCase()
  if (!q || !nodes.length) { list.hidden = true; found = []; return }
  const score = (n: Node) => {
    const l = n.label.toLowerCase(), h = n.hint.toLowerCase()
    return l === q ? 0 : l.startsWith(q) || l.split('-').some(part => part.startsWith(q)) ? 1 : l.includes(q) ? 2 : h.includes(q) ? 3 : 9
  }
  found = nodes.map(n => [score(n), n] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label)).slice(0, 8).map(([, n]) => n)
  at = 0
  list.innerHTML = found.length
    ? found.map((n, i) => `<button type="button" class="qr-i${i === at ? ' on' : ''}" data-q="${esc(n.id)}"><span class="tile">${ico(n.kind)}</span><span class="nm"><span>${esc(n.label)}</span><small>${KIND[n.kind]} · ${esc(D[n.domain]?.title)}</small></span></button>`).join('')
    : '<p class="qr-none">Nothing matches.</p>'
  list.hidden = false
}
function move(by: number) {
  if (!found.length) return
  at = (at + by + found.length) % found.length
  list.querySelectorAll('.qr-i').forEach((b, i) => b.classList.toggle('on', i === at))
}
function choose(id: string) {
  list.hidden = true; field.value = ''; field.blur()
  pick(id); jump(id)
}
field.oninput = search
field.onfocus = search
field.onkeydown = e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
  else if (e.key === 'Enter' && found[at]) { e.preventDefault(); choose(found[at]!.id) }
  else if (e.key === 'Escape') list.hidden = true
}
document.addEventListener('pointerdown', e => {
  const hit = (e.target as Element).closest<HTMLElement>('[data-q]')
  if (hit) { e.preventDefault(); choose(hit.dataset.q!); return }
  if (!(e.target as Element).closest('.k-field')) list.hidden = true
})

// ---------- the guide: opens with the page until "Don't show again"; ? or the help button opens it again ----------
const guideBox = $('#guide')
function guide(show: boolean) {
  guideBox.hidden = !show
  if (show) $('.g-go').focus()
  else if ($<HTMLInputElement>('#gno').checked) localStorage.setItem('sb-guide', 'off')
}
Object.assign(window, { guide })
guideBox.onclick = e => { if (e.target === guideBox || (e.target as Element).closest('.g-go')) guide(false) }

document.addEventListener('keydown', e => {
  const typing = (e.target as Element).closest('input,textarea')
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); field.focus(); field.select(); return }
  if (!guideBox.hidden && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); guide(false); return }
  if (e.key === 'Escape') { if (typing) (e.target as HTMLElement).blur(); else clearSel(); return }
  if (typing) return
  if (e.key === '?') guide(true)
  else if (e.key === '+' || e.key === '=') zoom(1.2)
  else if (e.key === '-') zoom(1 / 1.2)
  else if (e.key === '0') fit()
})
window.addEventListener('hashchange', () => { const id = hashId(); if (id && id !== sel && N[id]) { sel = id; tab = 0; render(); jump(id) } })

async function load() {
  const data = await fetch('/api/suite').then(answer => answer.ok ? answer.json() as Promise<{ nodes: Node[], edges: Edge[], domains: Domain[] }> : null, () => null)
  if (!data) {
    $('#app').innerHTML = '<div class="k-loading k-error" role="status" aria-live="assertive">The map could not be loaded. Reload the page to try again.</div>'
    return
  }
  ;({ nodes, edges, domains } = data)
  N = Object.fromEntries(nodes.map(n => [n.id, n]))
  D = Object.fromEntries(domains.map(d => [d.id, d]))
  const id = hashId()
  sel = id && N[id] ? id : null
  render()
  if (sel) jump(sel, true)
  const q = new URLSearchParams(location.search).get('q')
  if (q) { field.value = q; field.focus() }
  else if (localStorage.getItem('sb-guide') !== 'off') guide(true)
}
load()
