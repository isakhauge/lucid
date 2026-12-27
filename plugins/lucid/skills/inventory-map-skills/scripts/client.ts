/// <reference lib="dom" />
// The graph page in the browser: draws the map from /api/suite, and runs the links, the details panel, search, the
// guide, pan and zoom, and the panel's resize. browse.ts serves it as JavaScript through Bun.Transpiler.
import { search as matches } from './search.ts'
import type { Domain, Edge, Kind, Node } from './suite.ts'

type Box = { d: Domain, x: number, y: number, w: number, h: number }
/** A row of the map with Layers, full width; the one for scripts and MCP servers has no label. */
type Band = { label: string, x: number, y: number, w: number, h: number }
/** Every link from the skills of one Skill Domain to those of another, drawn as one arrow. */
type Arc = { a: string, b: string, links: Edge[], bad: boolean }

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
const loading = (text: string) => `<div class="k-loading sm" role="status"><picture><source srcset="/gem-still.webp" media="(prefers-reduced-motion: reduce)"><img class="k-gem" src="/gem.webp" alt=""></picture>${esc(text)}</div>`
const glyph = (d: string) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const ico = (kind: Kind) => glyph(ICON[kind])
const COPY = 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2', DONE = 'M20 6 9 17l-5-5', CLOSE = 'M18 6 6 18M6 6l12 12'

let nodes: Node[] = [], edges: Edge[] = [], N: Record<string, Node> = {}, D: Record<string, Domain> = {}, domains: Domain[] = []
let arcs: Arc[] = [], warnings: string[] = []
let sel: string | null = null, tab = 0
/** What a user types to start a skill, or the bare name of one that a user cannot start. */
const called = (n: Node) => n.kind === 'door' || n.kind === 'typed' ? `/${n.full ?? n.label}` : n.label

// ---------- selection ----------
const hashId = () => decodeURIComponent(/#\/skill\/(.+)/.exec(location.hash)?.[1] ?? '') || null
const linksOf = (id: string | null) => ({ out: edges.filter(e => e.a === id), inn: edges.filter(e => e.b === id) })
/** Shows a skill, script or server, and adds it to the browser's history, so Back returns to the one before. */
function pick(id: string, stay = false) {
  if (!N[id]) return
  if (id !== sel) history.pushState(null, '', `${location.pathname}#/skill/${encodeURIComponent(id)}`)
  show(id, stay)
}
function clearSel() {
  if (!sel) return
  history.pushState(null, '', location.pathname)
  show(null)
}
/** Whether the overview showed when the panel opened: closing the panel then returns to it. */
let cameFar = false
/** Selects a node, or none. The map moves to its card, or with `stay` only as far as the panel or the frame needs. */
function show(id: string | null, stay = false) {
  const from = id ? cardAt(id) : null, was = sel
  if (id && !sel) cameFar = far
  if (id !== sel) { sel = id; tab = 0; drawPanel() }
  if (!id) { if (cameFar && !far) overview(); else mark(); focusCard(was); return }
  if (far) {
    far = false
    draw()
    // A card that the overview shows grows from where it was there.
    if (from) place(id, from.x, from.y, NEAR_K)
    jump(id, !from)
  } else { mark(); stay ? reveal(id) : jump(id) }
  // A keyboard goes on in the panel, which says what it is; closing it goes back to the card.
  $('#p-title').focus({ preventScroll: true })
}
/** Puts the focus on a card, or on its Front Door where the overview does not show the card. */
function focusCard(id: string | null) {
  const of = (one: string | undefined) => document.querySelector<HTMLElement>(`.world>[data-id="${CSS.escape(one ?? '')}"]`)
  if (id) (of(id) ?? of(N[id]?.domain))?.focus({ preventScroll: true })
}
/** Under the panel as a sheet the map cannot be seen, so it cannot be reached either. */
const narrow = matchMedia('(max-width:899px)')
const cover = () => { $('#vp').inert = !!sel && narrow.matches }

// ---------- the map ----------
const W = 280, H = 60, G = 36, PAD = 20, GAP = 80, OUTER = 30
const view = { x: 0, y: 0, k: 0.7 }
let P: Record<string, { x: number, y: number }> = {}, world = { w: 0, h: 0 }
let bands: Band[] = [], boxes: Box[] = []
// With Layers the map has two levels. The overview (`far`) shows each Layer with a card per Front Door, sized to the
// window, so it is read without zooming. Zooming in, or picking a skill, shows the whole map, with every skill in it;
// zooming out under FAR_K, where its names get too small to read, returns to the overview.
const FAR_K = 0.6, NEAR_K = 0.8
let far = false, farK = 1
/** Where domain arrows run on the level that shows: how far apart their lanes are, the space between two bands, and the part of a box they start and end on. */
let paths = { lane: 14, outer: 30, gap: 56, pad: 20, w: 280 }

const header = (d: Domain) => `<div class="gh"><h2>${esc(d.title)}</h2><p>${esc(d.card ?? d.concern ?? d.text)}</p>${d.note ? `<span class="chip">${esc(d.note)}</span>` : ''}${d.warnings.map(w => `<span class="chip warn">${esc(w)}</span>`).join('')}</div>`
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
/** The main front door of a group, the one named as the group is. */
const mainDoor = (d: Domain) => N[d.id]?.kind === 'door' ? N[d.id] : undefined
/** What a front door gives the user: its card, or without one its own concern, or that of its Skill Domain for the main one. */
const saysOf = (n: Node) => n.card ?? n.concern ?? D[n.domain]?.concern ?? n.hint
/** The cards of a group, its front doors first, and the main one before the others. */
const membersOf = (d: Domain) => nodes.filter(n => n.domain === d.id).sort((a, b) => Number(b.id === d.id) - Number(a.id === d.id) || Number(b.kind === 'door') - Number(a.kind === 'door') || a.label.localeCompare(b.label))

// With Layers: one band per Layer, each group's text at the left of its cards, so a band stays low. Domain arrows run
// only in the space between bands and in lanes left of them, so they never cross a card. Each source has its own lane
// and its own height in that space, and the arrows of one source share them.
const LABEL = 110, INSET = 16, LANE = 14, ACROSS = 7
const banded = () => domains.some(d => d.layer !== undefined)
const lanes = () => [...new Set(arcs.map(arc => arc.a))]
function layoutBands(): Box[] {
  P = {}; bands = []
  paths = { lane: LANE, outer: OUTER, gap: Math.max(56, lanes().length * 8 + 32), pad: PAD, w: W }
  const boxes: Box[] = [], left = OUTER + (arcs.length ? lanes().length * LANE + 20 : 0)
  let y = OUTER, right = 0
  for (const row of [...new Set(domains.map(d => d.row))].sort((a, b) => a - b)) {
    const inRow = domains.filter(d => d.row === row), across = Math.max(2, Math.floor(ACROSS / inRow.length))
    const sized = inRow.map(d => {
      const members = membersOf(d), cols = Math.min(across, members.length), lines = cols ? Math.ceil(members.length / cols) : 0
      return { d, members, cols, cards: Math.max(0, lines * (H + G) - G), head: headerHeight(d, W + PAD * 2) }
    })
    const h = PAD * 2 + Math.max(...sized.map(one => Math.max(one.cards, one.head)))
    let x = left + LABEL
    for (const { d, members, cols, cards } of sized) {
      const w = PAD * 2 + W + cols * (W + G), top = y + INSET + (h - cards) / 2
      members.forEach((n, i) => P[n.id] = { x: x + PAD + (1 + i % cols) * (W + G), y: top + Math.floor(i / cols) * (H + G) })
      boxes.push({ d, x, y: y + INSET, w, h })
      x += w + G
    }
    right = Math.max(right, x - G)
    const layer = inRow[0]!.layer
    bands.push({ label: layer === undefined ? '' : layer === null ? 'No Layer' : `Layer ${layer}`, x: left, y, w: 0, h: h + INSET * 2 })
    y += h + INSET * 2 + paths.gap
  }
  for (const band of bands) band.w = right + INSET - left
  world = { w: right + INSET + OUTER, h: y - paths.gap + OUTER }
  return boxes
}
/** The overview: a band per Layer with one card per Skill Domain, as wide as the window allows. In a window too narrow
 *  for the fullest Layer on one line, its cards wrap, and the arrows, which would cross them, are left out. */
const DOOR_H = 56, DOOR_W = 168, FAR_GAP = 16
let wraps = false
function layoutFar(vw: number, vh: number): Box[] {
  P = {}; bands = []
  const boxes: Box[] = [], shown = domains.filter(d => d.layer !== undefined), rows = [...new Set(shown.map(d => d.row))].sort((a, b) => a - b)
  const most = Math.max(...rows.map(row => shown.filter(d => d.row === row).length)), outer = 16, inset = 6, lane = 8
  const lanesW = arcs.length ? lanes().length * lane + 12 : 0, across = vw - outer * 2 - lanesW - 80 - inset
  wraps = (across - (most - 1) * FAR_GAP) / most < DOOR_W
  const room = wraps ? vw - outer * 2 - inset * 2 : across, cols = wraps ? Math.max(1, Math.floor((room + FAR_GAP) / (DOOR_W + FAR_GAP))) : most
  const w = Math.min(300, (room - (cols - 1) * FAR_GAP) / cols), head = wraps ? 24 : 0
  const left = outer + (wraps ? 0 : lanesW), first = left + (wraps ? inset : 80), width = first - left + cols * (w + FAR_GAP) - FAR_GAP + inset
  const tall = (row: number) => head + inset * 2 + Math.ceil(shown.filter(d => d.row === row).length / cols) * (DOOR_H + 12) - 12
  const free = (vh - outer * 2 - rows.reduce((sum, row) => sum + tall(row), 0)) / Math.max(1, rows.length - 1)
  paths = { lane, outer, gap: wraps ? 12 : Math.max(22, Math.min(60, free)), pad: 16, w: w - 32 }
  let y = outer
  for (const row of rows) {
    const inRow = shown.filter(d => d.row === row), layer = inRow[0]!.layer
    inRow.forEach((d, i) => {
      const box = { d, x: first + (i % cols) * (w + FAR_GAP), y: y + head + inset + Math.floor(i / cols) * (DOOR_H + 12), w, h: DOOR_H }
      boxes.push(box)
      const door = mainDoor(d)
      if (door) P[door.id] = { x: box.x, y: box.y }
    })
    bands[row] = { label: layer === null ? 'No Layer' : `Layer ${layer}`, x: left, y, w: width, h: tall(row) }
    y += tall(row) + paths.gap
  }
  world = { w: left + width + outer, h: y - paths.gap + outer }
  return boxes
}
/** A domain arrow: out of one box, along the space between bands, by its lane past the bands it skips, into the other. */
function route(arc: Arc, boxes: Box[]) {
  const s = boxes.find(b => b.d.id === arc.a)!, t = boxes.find(b => b.d.id === arc.b)!
  const all = lanes(), i = all.indexOf(arc.a), part = (i + 1) / (all.length + 1)
  const up = t.d.row < s.d.row, down = t.d.row > s.d.row
  const first = up ? s.d.row - 1 : s.d.row, last = down ? t.d.row - 1 : t.d.row
  const space = (row: number) => bands[row]!.y + bands[row]!.h + part * paths.gap
  const sx = s.x + paths.pad + part * paths.w, tx = t.x + paths.pad + part * paths.w, lane = paths.outer + i * paths.lane
  return rounded([
    [sx, up ? s.y : s.y + s.h], [sx, space(first)],
    ...first === last ? [] : [[lane, space(first)], [lane, space(last)]] as [number, number][],
    [tx, space(last)], [tx, down ? t.y : t.y + t.h],
  ])
}
/** A path through points with its corners rounded. */
function rounded(points: [number, number][]) {
  const at = points.filter((p, i) => !i || p[0] !== points[i - 1]![0] || p[1] !== points[i - 1]![1])
  const toward = (p: [number, number], q: [number, number]) => {
    const size = Math.hypot(q[0] - p[0], q[1] - p[1]), r = Math.min(10, size / 2) / size
    return `${p[0] + (q[0] - p[0]) * r},${p[1] + (q[1] - p[1]) * r}`
  }
  return at.map((p, i) => !i ? `M${p}` : i === at.length - 1 ? `L${p}` : `L${toward(p, at[i - 1]!)} Q${p} ${toward(p, at[i + 1]!)}`).join(' ')
}
/** The arrows between Skill Domains. On the whole map with a skill selected, only those that break the Layer rule. */
const arcPaths = () => far && wraps ? '' : arcs.map((arc, i) => {
  if (sel && !far && !arc.bad) return ''
  const d = route(arc, boxes), k = arc.bad ? 'bad' : 'dom'
  return `<path class="e-dm ${k}" data-line="${i}" d="${d}" marker-end="url(#ar-${k})"/><path class="e-hit" data-arc="${i}" d="${d}"/>`
}).join('')
/** Arrows are faint until something points at them: then the arrow under the pointer, or those of the Skill Domain under
 *  it, stand out, the ones that go out of it in blue, and the others almost go. */
let lit = ''
function light(over: Arc[], domain?: string) {
  const on = new Set(domain ? arcs.filter(arc => arc.a === domain || arc.b === domain) : over)
  const key = `${domain ?? ''}|${[...on].map(arc => arcs.indexOf(arc))}`
  if (key === lit) return
  lit = key
  $('#edges').classList.toggle('lit', on.size > 0)
  document.querySelectorAll<SVGElement>('[data-line]').forEach(line => {
    const arc = arcs[Number(line.dataset.line)]!, way = !on.has(arc) ? '' : domain === arc.b ? 'in' : 'out'
    const k = arc.bad ? 'bad' : way || 'dom'
    line.setAttribute('class', `e-dm ${k}${way ? ' on' : ''}`)
    line.setAttribute('marker-end', `url(#ar-${k})`)
    // Arrows of one source share a lane, so the ones that stand out are drawn last.
    if (way) line.parentNode!.append(line)
  })
}
/** With nothing under the pointer, the card with the keyboard's focus counts as pointed at, and the overview keeps the arrows of the selected skill's domain. */
const rest = () => light([], document.querySelector<HTMLElement>('.world>[data-id]:focus-visible')?.dataset.domain ?? (far && sel ? N[sel]!.domain : undefined))
/** The skill links behind the arrows under the pointer, as arrows of one source share a lane; none hides the list. */
function tip(e: PointerEvent | null) {
  const box = document.getElementById('tip')
  if (!box) return
  const under = e?.target as Element | undefined
  const over = e && under?.closest('[data-arc]') ? document.elementsFromPoint(e.clientX, e.clientY).flatMap(one => (one as SVGElement).dataset?.arc ?? []).map(i => arcs[Number(i)]!) : []
  const domain = under?.closest<HTMLElement>('[data-domain]')?.dataset.domain
  if (over.length) light(over)
  else if (domain && (far || !sel)) light([], domain)
  else rest()
  box.hidden = !over.length
  if (!e || !over.length) return
  box.innerHTML = over.map(arc => `<b>${esc(arc.a)} → ${esc(arc.b)}</b>${arc.links.map(l => `<p${l.breaks ? ' class="bad"' : ''}>${esc(l.a)} → ${esc(l.b)}${l.breaks ? `<small>${esc(l.breaks)}</small>` : ''}</p>`).join('')}`).join('')
  const r = $('#vp').getBoundingClientRect()
  box.style.left = `${Math.max(8, Math.min(e.clientX - r.left + 14, r.width - box.offsetWidth - 8))}px`
  box.style.top = `${Math.max(8, Math.min(e.clientY - r.top + 14, r.height - box.offsetHeight - 8))}px`
}

function layout(): Box[] {
  if (far) { const r = $('#vp').getBoundingClientRect(); return layoutFar(r.width, r.height) }
  if (banded()) return layoutBands()
  P = {}; bands = []
  const boxes: Box[] = []
  const rows = [...new Set(domains.map(d => d.row))].sort((a, b) => a - b)
  let y = OUTER, right = 0
  for (const row of rows) {
    let x = OUTER, tallest = 0
    for (const d of domains.filter(one => one.row === row)) {
      const members = membersOf(d)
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
const markers = (prefix: string) => `<defs>${['out', 'in', 'dom', 'bad'].map(k => `<marker id="${prefix}-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto"><path class="mk-${k}" d="M0,1L9,5L0,9z"/></marker>`).join('')}</defs>`
const sample = (k: string, line = 'e-ln') => `<svg class="ln" viewBox="0 0 36 10">${markers('lg')}<path class="${line} ${k}" d="M1,5H30" marker-end="url(#lg-${k})"/></svg>`

function card(n: Node) {
  const p = P[n.id]
  if (!p) return ''
  const also = D[n.domain]?.also, small = far ? `${also ? `also ${also.join(', ')} · ` : ''}${saysOf(n)}` : KIND[n.kind], warn = n.warnings.length ? `<span class="warn" title="${esc(n.warnings.join('\n'))}">!</span>` : ''
  return `<button type="button" class="node ${FAMILY[n.kind]}${called(n) === n.label ? '' : ' cmd'}" style="left:${p.x}px;top:${p.y}px" data-id="${esc(n.id)}" data-domain="${esc(n.domain)}" title="${esc(far ? small : n.card ?? n.hint)}"><span class="tile">${ico(n.kind)}</span><span class="nm"><span>${esc(called(n))}</span><small>${esc(small)}</small></span>${warn}</button>`
}

/** A link of the selected card, red when it breaks the Layer rule. */
const link = (e: Edge, way: 'out' | 'in') => `<path class="e-ln ${way}${e.breaks ? ' bad' : ''}" d="${curve(e.a, e.b)}" marker-end="url(#ar-${e.breaks ? 'bad' : way})"/>`

/** The frame of the page, once: the map, the details panel and the handle between them. */
function frame() {
  $('#app').innerHTML = `<div class="vp" id="vp"><div class="world" id="world"></div><div class="zoom"><button type="button" class="k-sec" data-zoom="out" aria-label="Zoom out">−</button><button type="button" class="k-sec" data-zoom="in" aria-label="Zoom in">+</button><button type="button" class="k-sec" data-zoom="fit" title="Reset the zoom to show the whole map">Reset</button></div><details class="legend k-card cap${banded() ? ' right' : ''}" id="legend"><summary>Legend</summary><div id="keys"></div></details>${warnings.length ? `<div class="notes">${warnings.map(w => `<span class="chip warn">${esc(w)}</span>`).join('')}</div>` : ''}<div class="tip k-card" id="tip" hidden></div></div><section class="panel" id="panel" aria-labelledby="p-title" hidden></section><div class="rz" id="rz" role="separator" tabindex="0" aria-orientation="vertical" aria-controls="panel" aria-label="Resize the details panel" title="Drag or use the arrow keys to resize, double-click to reset"><span class="grip"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01"/></svg></span></div>`
  const width = Number(localStorage.getItem('sb-pw'))
  if (width) $('#app').style.setProperty('--pw', `${width}px`)
  panAndZoom()
  resizer()
  narrow.onchange = cover
  // The legend is open where it leaves room for the map. The overview is laid out for its window, so it follows it.
  let roomy: boolean | null = null, size = ''
  new ResizeObserver(() => {
    const r = $('#vp').getBoundingClientRect(), now = r.width >= 1360 && r.height >= 600
    if (now !== roomy) { roomy = now; $<HTMLDetailsElement>('#legend').open = now }
    if (far && size !== `${r.width} ${r.height}`) overview()
    size = `${r.width} ${r.height}`
  }).observe($('#vp'))
}
/** What the legend explains: only the cards and the lines that the level shown holds. */
function keys() {
  const shown = Object.keys(P).map(id => N[id]!), lines = !(far && wraps), rows: [string, string][] = []
  const bad = far ? arcs.some(arc => arc.bad) : edges.some(e => e.breaks)
  if (lines && (far ? arcs : edges).length) rows.push([sample('out'), 'goes out'], [sample('in'), 'comes in'])
  if (lines && arcs.length) rows.push([sample('dom', 'e-dm'), 'domain link'])
  if (lines && bad) rows.push([sample('bad', 'e-dm'), 'breaks the Layer rule'])
  return (Object.keys(KIND) as Kind[]).filter(k => shown.some(n => n.kind === k)).map(k => `<span${FAMILY[k] === 'code' || FAMILY[k] === 'data' ? ' class="mono"' : ''}>${ico(k)}${KIND[k]}</span>`).join('')
    + rows.map(([line, says]) => `<span>${line}${says}</span>`).join('')
}
/** Lays the map out and draws its bands, groups and cards; what depends on the selection is in mark(). */
function draw() {
  const held = document.activeElement?.closest<HTMLElement>('.world>[data-id]')?.dataset.id ?? null
  boxes = layout()
  const box = (b: Box) => `style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px" data-domain="${esc(b.d.id)}"`
  const at = $('#world')
  at.className = `world${far ? ' far' : ''}${far && wraps ? ' wraps' : ''}${far && boxes[0]!.w < 230 ? ' slim' : ''}`
  at.style.setProperty('--nw', far ? `${boxes[0]?.w ?? W}px` : `${W}px`)
  at.innerHTML = `${
    bands.filter(b => b.label).map(b => `<div class="band${b.label === 'No Layer' ? ' none' : ''}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"><span>${b.label}</span></div>`).join('')
  }${
    // In the overview a Skill Domain is its main Front Door's card; one without it has only its name.
    far ? boxes.filter(b => !mainDoor(b.d)).map(b => `<div class="node none" ${box(b)}><span class="nm"><span>${esc(b.d.title)}</span><small>${esc(b.d.note ?? b.d.card ?? b.d.concern ?? b.d.text)}</small></span></div>`).join('')
      : boxes.map(b => `<div class="k-glass" ${box(b)}>${header(b.d)}</div>`).join('')
  }<svg id="edges" aria-hidden="true"></svg>${
    // In the order they are laid out, so Tab goes through them as they are read.
    Object.keys(P).map(id => card(N[id]!)).join('')
  }`
  $('#keys').innerHTML = keys()
  focusCard(held)
  mark()
}
/** Shows the selection on the map: its card, the links of the selected skill, and the other cards faded. */
function mark() {
  const { out, inn } = linksOf(sel), near = new Set([sel, ...out.map(e => e.b), ...inn.map(e => e.a)])
  document.querySelectorAll<HTMLElement>('.world>[data-id]').forEach(one => {
    const id = one.dataset.id!
    one.classList.toggle('sel', id === sel)
    if (id === sel) one.setAttribute('aria-current', 'true'); else one.removeAttribute('aria-current')
    one.classList.toggle('dim', !!sel && !far && !near.has(id))
  })
  $('#edges').innerHTML = `${markers('ar')}${arcPaths()}${far ? '' : out.map(e => link(e, 'out')).join('') + inn.map(e => link(e, 'in')).join('')}`
  lit = ''
  rest()
}
function drawPanel() {
  const n = sel ? N[sel] : undefined, box = $('#panel')
  $('#app').className = n ? 'app' : 'app none'
  box.hidden = !n
  box.innerHTML = n ? panel(n) : ''
  box.scrollTop = 0
  cover()
  if (n) { pin(); $('#rz').dispatchEvent(new Event('width')); renderDoc() }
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
/** The whole map in the frame, at its real size at most. The overview keeps its cards readable: what does not fit is below. */
function fit() {
  halt()
  const r = $('#vp').getBoundingClientRect(), whole = Math.min(r.width / world.w, r.height / world.h)
  view.k = far ? Math.min(1, Math.max(wraps ? 1 : 0.85, whole), r.width / world.w) : Math.max(0.2, Math.min(2, whole * 0.96))
  view.x = (r.width - world.w * view.k) / 2
  view.y = Math.max(far ? 0 : -Infinity, (r.height - world.h * view.k) / 2)
  farK = view.k
  apply()
}
/** Shows the overview; a map without Layers has none, and shows whole. */
function overview() {
  if (banded()) { far = true; draw() }
  fit()
}
/** Where a card's corner is in the frame, null when this level does not show the card. */
const cardAt = (id: string) => { const p = P[id]; return p ? { x: view.x + p.x * view.k, y: view.y + p.y * view.k } : null }
/** Puts a card's corner at a point of the frame, at a zoom. */
function place(id: string, x: number, y: number, k: number) {
  const p = P[id]
  if (p) { Object.assign(view, { k, x: x - p.x * k, y: y - p.y * k }); apply() }
}
/** From the overview to the whole map, at the Skill Domain nearest to a point of the frame. */
function enter(cx: number, cy: number) {
  const x = (cx - view.x) / view.k, y = (cy - view.y) / view.k
  const away = (b: Box) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h))
  const id = [...boxes].sort((a, b) => away(a) - away(b))[0]?.d.id
  far = false
  draw()
  const box = boxes.find(b => b.d.id === id)
  if (!box) { fit(); return }
  // Its text and first cards at the point, however long the group is.
  view.k = NEAR_K
  view.x = cx - (box.x + Math.min(box.w, W * 2.5) / 2) * view.k
  view.y = cy - (box.y + box.h / 2) * view.k
  apply()
}
/** Zooms by `f` around a point of the map's frame, its centre when none is given. */
function zoom(f: number, cx?: number, cy?: number) {
  halt()
  const r = $('#vp').getBoundingClientRect()
  const x = cx ?? r.width / 2, y = cy ?? r.height / 2
  if (far && view.k * f > farK * 1.15) { enter(x, y); return }
  if (!far && banded() && view.k * f < FAR_K) { overview(); return }
  const k = Math.max(far ? farK : 0.2, Math.min(2, view.k * f))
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
  vp.onpointerdown = e => { if ((e.target as Element).closest('.zoom,.legend')) return; halt(); from = { x: e.clientX, y: e.clientY }; moved = 0 }
  vp.onpointermove = e => {
    tip(from || (e.target as Element).closest('.zoom,.legend') ? null : e)
    if (!from) return
    moved += Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y)
    view.x += e.clientX - from.x; view.y += e.clientY - from.y
    from = { x: e.clientX, y: e.clientY }
    if (moved > 4) vp.classList.add('drag')
    apply()
  }
  vp.onpointerup = () => { from = null; setTimeout(() => vp.classList.remove('drag'), 0) }
  vp.onpointerleave = e => { vp.onpointerup!(e); tip(null) }
  vp.onclick = e => {
    const target = e.target as Element
    const z = target.closest<HTMLElement>('[data-zoom]')
    if (z) { const how = z.dataset.zoom; how === 'fit' ? fit() : zoom(how === 'in' ? 1.2 : 1 / 1.2); return }
    if (moved > 4) return
    const hit = target.closest<HTMLElement>('[data-id]')
    if (hit) pick(hit.dataset.id!, true)
    else if (!target.closest('.legend')) clearSel()
  }
  // Tab brings the next card into the frame by moving the map, not by the browser scrolling the frame under it.
  vp.onscroll = () => { vp.scrollTop = vp.scrollLeft = 0 }
  vp.addEventListener('focusin', e => {
    const one = e.target as HTMLElement
    if (one.dataset.id && one.matches(':focus-visible')) { rest(); reveal(one.dataset.id) }
  })
  vp.addEventListener('focusout', rest)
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
  const rows: [string, string[]][] = [['Text for Claude', n.card && n.about ? [n.about] : []], ['Takes', n.takes ? [n.takes] : []], ...n.fields ?? []]
  const list = rows.filter(([, values]) => values.length).map(([label, values]) =>
    `<dt>${esc(label)}</dt><dd>${values.map(value => `<span>${esc(value)}</span>`).join('')}</dd>`).join('')
  const lead = n.card ?? n.about ?? (n.kind === 'script' ? n.hint : '')
  const warnings = n.warnings.length ? `<ul class="warns">${n.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''
  const over = `<div class="p-band p-over">${ico(n.kind)}<span>${esc(KIND[n.kind])}</span>${d ? `<i aria-hidden="true"></i><span>${esc(d.title)}</span>` : ''}</div>`
  const base = n.path?.replace(/[^/]*$/, '') ?? ''
  const tabs = tabsOf(n).map((path, i) => `<button type="button" data-tab="${i}">${esc(base && path.startsWith(base) ? path.slice(base.length) : path)}</button>`).join('')
  const copy = called(n) === n.label ? 'Copy the name' : 'Copy the command'
  return `${over}<div class="p-band p-name" id="p-name"><h2 id="p-title" tabindex="-1">${esc(called(n))}</h2><button type="button" class="k-ib" data-copy="${esc(called(n))}" aria-label="${copy}" title="${copy}">${glyph(COPY)}</button><button type="button" class="k-ib close" data-close aria-label="Close the details" title="Close, Esc">${glyph(CLOSE)}</button></div><div class="p-band p-meta">${n.intent ? `<p class="intent">${esc(n.intent)}</p>` : ''}${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${list ? `<dl class="kv">${list}</dl>` : ''}${warnings}</div><div class="p-band p-bar" id="p-bar"><div id="tabs" class="tabs">${tabs}</div></div><div id="doc" class="doc"></div>${linkList(n.id)}`
}
/** Puts the command or the name on the clipboard and shows a tick on the button for a moment; where the browser refuses, the name
 *  is selected instead, ready for Ctrl+C. */
async function copyName(button: HTMLElement) {
  try { await navigator.clipboard.writeText(button.dataset.copy!) } catch { getSelection()?.selectAllChildren($('#p-name h2')); return }
  button.innerHTML = glyph(DONE); button.classList.add('ok'); button.setAttribute('aria-label', 'Copied')
  setTimeout(() => { button.innerHTML = glyph(COPY); button.classList.remove('ok'); button.setAttribute('aria-label', button.title) }, 1500)
}
/** Tells the tabs how tall the name above them is, so they stop under it, also when the panel's width wraps the name.
 *  The tabs scroll sideways when they do not fit, by the wheel too. */
function pin() {
  const name = $('#p-name'), aside = $('.panel'), tabs = $('#tabs')
  const watch = new ResizeObserver(() => { aside.style.setProperty('--th', `${name.offsetHeight}px`); tabEdges(); scrollers() })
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
      return ids.length ? `<dt>${REL[k][outgoing ? 0 : 1]}<span>${ids.length}</span></dt><dd>${ids.map(other => `<button type="button" class="chip" data-id="${esc(other)}">${ico(N[other]!.kind)}${esc(called(N[other]!))}</button>`).join('')}</dd>` : ''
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
  $('#tabs').querySelectorAll('button').forEach((one, i) => {
    one.classList.toggle('on', i === tab)
    if (i === tab) one.setAttribute('aria-current', 'true'); else one.removeAttribute('aria-current')
  })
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
  if (!shown()) return
  box.innerHTML = body ?? '<p class="note">This file could not be read.</p>'
  box.querySelectorAll('table').forEach(one => { const wrap = document.createElement('div'); wrap.className = 'scroll'; one.replaceWith(wrap); wrap.append(one) })
  scrollers()
}
/** Code and tables wider than the panel scroll sideways, so a keyboard has to be able to reach them. */
function scrollers() {
  document.querySelectorAll<HTMLElement>('.doc pre,.doc .scroll').forEach(one => {
    const wide = one.scrollWidth > one.clientWidth
    if (wide) { one.tabIndex = 0; one.setAttribute('role', 'group'); one.setAttribute('aria-label', one.tagName === 'PRE' ? 'Code' : 'Table') }
    else for (const name of ['tabindex', 'role', 'aria-label']) one.removeAttribute(name)
  })
}
/** The panel's resize handle: drag it, or use the arrow keys, Home and End; the width is kept between visits, and a
 *  double-click resets it. */
function resizer() {
  const rz = $('#rz'), app = $('#app')
  const now = () => $('#panel').getBoundingClientRect().width, most = () => app.getBoundingClientRect().width * 0.55
  const say = () => { const share = (px: number) => String(Math.round(px / app.getBoundingClientRect().width * 100)); rz.setAttribute('aria-valuenow', share(now())); rz.setAttribute('aria-valuemin', share(360)); rz.setAttribute('aria-valuemax', '55') }
  const to = (width: number) => { app.style.setProperty('--pw', `${Math.round(Math.max(360, Math.min(most(), width)))}px`); say() }
  const keep = () => localStorage.setItem('sb-pw', String(parseInt(app.style.getPropertyValue('--pw'))))
  rz.addEventListener('width', say)
  rz.onpointerdown = e => { rz.setPointerCapture(e.pointerId); rz.classList.add('on'); document.body.style.cursor = 'col-resize' }
  rz.onpointermove = e => { if (rz.classList.contains('on')) to(app.getBoundingClientRect().right - e.clientX) }
  rz.onpointerup = () => { rz.classList.remove('on'); document.body.style.cursor = ''; if (app.style.getPropertyValue('--pw')) keep() }
  rz.ondblclick = () => { app.style.removeProperty('--pw'); localStorage.removeItem('sb-pw'); say() }
  rz.onkeydown = e => {
    const width = { ArrowLeft: now() + 32, ArrowRight: now() - 32, Home: 360, End: most() }[e.key]
    if (width === undefined) return
    e.preventDefault()
    to(width)
    keep()
  }
}
document.addEventListener('click', e => {
  const target = e.target as Element
  const t = target.closest<HTMLElement>('[data-tab]')
  if (t) { tab = Number(t.dataset.tab); renderDoc(); return }
  if (target.closest('[data-close]')) { clearSel(); return }
  const copy = target.closest<HTMLElement>('[data-copy]')
  if (copy) { copyName(copy); return }
  const chip = target.closest<HTMLElement>('.panel [data-id]')
  if (chip) { pick(chip.dataset.id!); return }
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
  if (other) pick(other.id)
})

// ---------- search: up to 8 matches under the field; arrows move, Enter opens, Esc closes ----------
let found: Node[] = [], at = 0
const field = $<HTMLInputElement>('#q'), popup = $('#qr'), list = $('#ql')
/** Opens or closes the results. The focus stays in the field; which result Enter opens is told by its id. */
function results(show: boolean) {
  popup.hidden = !show
  field.setAttribute('aria-expanded', String(show && found.length > 0))
  move(0)
}
function search() {
  const asked = !!field.value.trim() && nodes.length > 0
  found = asked ? matches(nodes, domains, field.value).slice(0, 8) : []
  at = 0
  list.innerHTML = found.map((n, i) => `<div class="qr-i" role="option" id="q-${i}" aria-selected="false" data-q="${esc(n.id)}"><span class="tile">${ico(n.kind)}</span><span class="nm"><span>${esc(called(n))}</span><small>${KIND[n.kind]} · ${esc(n.kind === 'door' ? saysOf(n) : D[n.domain]?.title)}</small></span></div>`).join('')
  list.hidden = !found.length
  $('#qn').hidden = found.length > 0
  $('#qs').textContent = !asked ? '' : found.length ? `${found.length} result${found.length === 1 ? '' : 's'}` : 'Nothing matches.'
  results(asked)
}
function move(by: number) {
  if (found.length) at = (at + by + found.length) % found.length
  list.querySelectorAll('.qr-i').forEach((one, i) => { one.classList.toggle('on', i === at); one.setAttribute('aria-selected', String(i === at)) })
  if (found.length && !popup.hidden) field.setAttribute('aria-activedescendant', `q-${at}`); else field.removeAttribute('aria-activedescendant')
}
function choose(id: string) {
  field.value = ''
  search()
  pick(id)
}
field.oninput = search
field.onfocus = search
field.onblur = () => results(false)
field.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (popup.hidden) search(); else move(e.key === 'ArrowDown' ? 1 : -1) }
  else if (e.key === 'Enter' && !popup.hidden && found[at]) { e.preventDefault(); choose(found[at]!.id) }
  // Esc closes the results, then empties the field.
  else if (e.key === 'Escape') { if (popup.hidden) field.value = ''; else results(false) }
}
document.addEventListener('pointerdown', e => {
  const hit = (e.target as Element).closest<HTMLElement>('[data-q]')
  if (hit) { e.preventDefault(); choose(hit.dataset.q!); return }
  if (!(e.target as Element).closest('.k-field')) results(false)
})

// ---------- the guide: opens with the page until "Don't show again"; ? or the help button opens it again ----------
const guideBox = $<HTMLDialogElement>('#guide')
function guide(show: boolean) {
  if (!show) { guideBox.close(); return }
  if (!guideBox.open) guideBox.showModal()
  $('.g-go').focus()
}
Object.assign(window, { guide })
guideBox.onclose = () => { if ($<HTMLInputElement>('#gno').checked) localStorage.setItem('sb-guide', 'off') }
guideBox.onclick = e => { if (e.target === guideBox || (e.target as Element).closest('.g-go')) guide(false) }

document.addEventListener('keydown', e => {
  // The dialog closes itself on Esc; Enter closes it too, from anywhere in it.
  if (guideBox.open) { if (e.key === 'Enter') { e.preventDefault(); guide(false) } return }
  const typing = (e.target as Element).closest('input,textarea')
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); field.focus(); field.select(); return }
  // With one of these, a key is the browser's, such as its own zoom.
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Escape') { if (!typing) clearSel(); return }
  if (typing) return
  if (e.key === '?') guide(true)
  else if (e.key === '+' || e.key === '=') zoom(1.2)
  else if (e.key === '-') zoom(1 / 1.2)
  else if (e.key === '0') fit()
})
// Back, Forward and an edited address all arrive here.
window.addEventListener('popstate', () => { if (!nodes.length) return; const id = hashId(), to = id && N[id] ? id : null; if (to !== sel) show(to) })

async function load() {
  // The boxes are measured from their text, so the fonts come first; after 3 seconds at most, or not at all if one fails.
  const fonts = Promise.race([Promise.allSettled([...document.fonts].map(font => font.load())), new Promise(done => setTimeout(done, 3000))])
  const data = await fetch('/api/suite').then(answer => answer.ok ? answer.json() as Promise<{ nodes: Node[], edges: Edge[], domains: Domain[], warnings: string[] }> : null, () => null)
  if (!data) {
    $('#app').innerHTML = '<div class="k-loading k-error" role="status" aria-live="assertive">The map could not be loaded. Reload the page to try again.</div>'
    return
  }
  ;({ nodes, edges, domains, warnings } = data)
  N = Object.fromEntries(nodes.map(n => [n.id, n]))
  D = Object.fromEntries(domains.map(d => [d.id, d]))
  // Only with Layers, and only between Skill Domains: scripts and MCP servers have no Layer.
  const pairs = new Map<string, Arc>()
  for (const e of edges) {
    const a = N[e.a]!.domain, b = N[e.b]!.domain
    if (a === b || D[a]!.layer === undefined || D[b]!.layer === undefined) continue
    const arc = pairs.get(`${a}\n${b}`) ?? { a, b, links: [], bad: false }
    arc.links.push(e); arc.bad ||= !!e.breaks
    pairs.set(`${a}\n${b}`, arc)
  }
  // Those that break the rule last, so they are drawn on top.
  arcs = [...pairs.values()].sort((x, y) => Number(x.bad) - Number(y.bad))
  await fonts
  const id = hashId()
  sel = id && N[id] ? id : null
  $('#app').className = sel ? 'app' : 'app none'
  frame()
  if (sel) { cameFar = banded(); drawPanel(); draw(); jump(sel, true) } else overview()
  const q = new URLSearchParams(location.search).get('q')
  if (q) { field.value = q; field.focus() }
  else if (localStorage.getItem('sb-guide') !== 'off') guide(true)
}
load()
