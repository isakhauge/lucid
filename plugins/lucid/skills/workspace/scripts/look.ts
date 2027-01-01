// The look of the gallery: all of its markup, its styles and its fixed texts. gallery.ts finds what to show.
// The page runs no script, and every value from a note goes through html``, which shows it as text.
import { RULE, type Gallery, type Version } from './gallery.ts'

const FOLDER = 'Can change only its own folder. No internet. Can read most of your files.'
/** What a version can reach. The one of a page has to be true in tests/gallery-browser.test.ts, the others in
 *  prototype-wall.test.ts there. run.ts of building-prototype-design writes them to the note, and has the same texts. */
export const LABEL = {
  page: 'Only in this Mission. Internet requests blocked.',
  folder: FOLDER,
  ports: `${FOLDER} Can reach databases and servers on this computer. Other computers in your network may be able to reach it.`,
  open: 'No wall. Can do anything you can do on this computer.',
  none: 'Not checked.',
}
/** On every gallery, because the label alone would claim more than holds. */
export const WARNING = 'A page made to get around the block could still reach the internet.'
/** By this line the script knows a gallery that it wrote. */
export const MARK = '<!-- Written by Lucid from the notes in this folder. Changes here are lost. -->'

class Html { constructor(readonly text: string) {} }
type Value = Html | string | false | Value[]
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const plain = (value: Value): string =>
  value === false ? '' : value instanceof Html ? value.text : Array.isArray(value) ? value.map(plain).join('')
    : value.replace(/[&<>"']/g, c => ESC[c]!)
const html = (parts: TemplateStringsArray, ...values: Value[]) =>
  new Html(parts.reduce((out, part, i) => out + plain(values[i - 1]!) + part))

const CSS = `/* Colors, type and card shadow are the ones in inventory-map-skills/assets/kit.css. */
:root{color-scheme:light dark;
 --ground:light-dark(#FBFBFD,#16181D);--card:light-dark(#FFFFFF,#1F2228);--fill:light-dark(#F0F0F3,#2B2F36);
 --ink:light-dark(#1D1D1F,#F5F5F7);--muted:light-dark(#5E5E63,#A1A1A6);--line:light-dark(#D2D2D7,#4B515C);--hair:light-dark(#E8E8ED,#2B2F36);
 --blue:light-dark(#0A66D8,#4C9BFF);--warn:#F5A04C;
 /* the dark card of a Front Door on the map (.node.answer): dark on the light page, light on the dark page */
 --v:light-dark(#1D1D1F,#F5F5F7);--v-ink:light-dark(#FFFFFF,#16181D);--v-muted:light-dark(#C7C7CC,#5E5E63);--v-edge:light-dark(#000000,#FFFFFF);--v-tile:light-dark(#3A3A3D,#D2D2D7);--v-focus:light-dark(#4C9BFF,#0A66D8);
 --shadow:0 1px 2px light-dark(rgba(40,52,76,.10),rgba(0,0,0,.35)),0 6px 14px light-dark(rgba(40,52,76,.08),rgba(0,0,0,.35));
 --sans:system-ui,-apple-system,"Segoe UI",sans-serif;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--ground);color:var(--ink);font:15px/1.5 var(--sans);overflow-wrap:break-word}
a{color:inherit;text-underline-offset:3px}
a:focus-visible{outline:2px solid var(--blue);outline-offset:3px;border-radius:4px}
h1,h2,h3,p,dl,dd,ul{margin:0;padding:0}ul{list-style:none}
.ico{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2.25;stroke-linecap:round;stroke-linejoin:round}
.skip{position:absolute;left:12px;top:-60px;z-index:2;padding:10px 14px;border-radius:8px;background:var(--card);color:var(--ink)}.skip:focus{top:6px}
.bar{display:flex;align-items:center;gap:8px;min-height:52px;padding:6px 32px;background:var(--card);border-bottom:1px solid var(--hair)}
.gem{width:26px;height:26px;flex:none}.bar b{font-weight:700;letter-spacing:-.01em}.bar span{color:var(--muted);font:500 13px var(--mono)}
main{max-width:1560px;margin:0 auto;padding:36px 32px 80px}
.top h1{font-size:clamp(26px,3vw,36px);line-height:1.15;font-weight:600;letter-spacing:-.025em;text-wrap:balance}
.top p{margin:10px 0 26px;color:var(--muted);max-width:110ch;text-wrap:pretty}
code{font:500 .92em var(--mono)}

/* versions: two side by side, one above the other when the window is narrow. Cards side by side share four rows, the
   name, the verdict, the preview and the foot, so that the previews line up. The space between the parts is a margin,
   because a gap would also stand beside the row of a verdict that no card has. An old browser has no subgrid. */
.versions{display:grid;gap:0 24px;margin-bottom:-24px;grid-template-columns:repeat(2,minmax(0,1fr))}
.v{display:grid;grid-row:span 4;grid-template-rows:auto auto auto auto;grid-template-rows:subgrid;align-content:start;margin-bottom:24px;padding:18px;border-radius:20px;background:var(--v);color:var(--v-ink);border:1px solid var(--v-edge);box-shadow:var(--shadow)}
.v>.name{grid-row:1}.v>.pick{grid-row:2}.v>.frame{grid-row:3}.v>.foot{grid-row:4}.v>*+*{margin-top:16px}
.v a:focus-visible{outline-color:var(--v-focus)}
.name{display:grid;grid-template-columns:36px minmax(0,1fr);gap:2px 12px;align-items:center;align-content:start}
.name i{grid-row:1/3;align-self:start;display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--v-tile);font:600 17px var(--mono)}
.name h2{font:600 18px/24px var(--sans);letter-spacing:-.01em}.name p{color:var(--v-muted);font-size:14px;line-height:21px}
.frame{overflow:hidden;border-radius:10px;background:#fff;border:1px solid light-dark(#000,#C9C9D0)}
.frame iframe{display:block;width:100%;height:640px;border:0;color-scheme:light}
/* fill the window: the link "Fill the window" makes .frame the target, "Close" moves the target back to the heading.
   Everything behind it is hidden, so the keyboard stays with the version. The preview is the same frame and keeps its state. */
.full{display:none}
body:has(.frame:target){visibility:hidden;overflow:hidden}
.v>.frame:target,.frame:target{visibility:visible;position:fixed;inset:0;margin:0;z-index:5;display:grid;grid-template-rows:auto minmax(0,1fr);border:0;border-radius:0;background:var(--v)}
.frame:target iframe{height:100%}
.frame:target .full{display:flex;align-items:center;gap:6px 24px;min-height:52px;padding:8px 24px;color:var(--v-ink);font-size:14px;line-height:20px}
.full b{font-weight:600;font-size:15px}.full span{color:var(--v-muted);flex:1 0 auto}.full a{flex:none;padding:6px 0;font-weight:600}
.v h2:focus{outline:none}.v h2:focus-visible{outline:2px solid var(--v-focus);outline-offset:3px;border-radius:4px}
.foot{display:flex;flex-wrap:wrap;gap:8px 20px;justify-content:space-between;align-items:flex-start;font-size:14px;line-height:21px}
.foot a{padding:3px 0}
.reach{display:flex;gap:8px;flex:0 1 46ch;padding:3px 0}.reach .ico{margin-top:3px}
.pick{display:flex;gap:10px;padding:12px 14px;border-radius:10px;background:var(--v-tile);font-size:15px;line-height:22px}.pick .ico{margin-top:3px}.pick b{display:block;font-weight:600}

/* one version, or the chosen one: words on the left, the preview on the right */
.versions.one{grid-template-columns:minmax(0,1fr)}
@media(min-width:1000px){.one .v{grid-template-columns:300px minmax(0,1fr);grid-row:auto;grid-template-rows:auto auto auto 1fr;column-gap:24px}.one .v>*{grid-column:1}.one .v>.frame{grid-column:2;grid-row:1/5;margin-top:0}.one .foot{flex-direction:column;justify-content:flex-start;align-self:start}.one .reach{flex:none}}

/* what to say in the chat: plain text, because nothing on this page can be pressed to change a version */
.say{margin-top:22px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 28px;color:var(--muted);font-size:14px;line-height:21px}
.say h2{font:500 14px/21px var(--sans);color:var(--ink)}
.say dl{display:flex;flex-wrap:wrap;gap:8px 36px}.say dt{display:inline;font:500 13px var(--mono);color:var(--ink)}.say dd{display:inline;margin-left:8px}

.list{margin-top:60px}.list h2{margin-bottom:12px;font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.015em}
.list li{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,5fr) 110px;gap:4px 32px;padding:16px 0;border-top:1px solid var(--hair)}
.list li:last-child{border-bottom:1px solid var(--hair)}
.list h3{font:500 15px/23px var(--sans)}.list li p{color:var(--muted);font-size:14px;line-height:23px}.list li a{color:var(--ink)}.list time{color:var(--muted);font-size:14px;line-height:23px;text-align:right}
.note{margin-top:40px;color:var(--muted);font-size:14px;line-height:21px}
.old{display:flex;gap:7px;color:var(--ink)!important}.old .ico{margin-top:4px}

@media(max-width:760px){.bar{padding:6px 16px}main{padding:24px 16px 56px}.versions{grid-template-columns:minmax(0,1fr)}.v{padding:14px;border-radius:16px}.frame iframe{height:560px}
 .say{grid-template-columns:1fr}.say dl{display:grid}.list{margin-top:44px}.frame:target .full{flex-wrap:wrap;padding:8px 16px}.full span{order:3;flex:1 0 100%}.full b{margin-right:auto}.list li{grid-template-columns:1fr}.list time{text-align:left}}
@media(forced-colors:active){.v,.frame,.pick,.name i{border:1px solid CanvasText}}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* not in the design: a version without a preview, one that is out of date, and an earlier version, which is hidden until its link is followed */
.reach.q{padding:10px 12px;border:1px dashed var(--v-muted);border-radius:10px}
.run{flex:1 1 100%}.run a{display:block;width:fit-content;margin-bottom:2px;font-weight:600;font-size:15px}
.one .v.bare{grid-template-columns:minmax(0,1fr)}
.away:not(:target){display:none}
`

const GEM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="gem" aria-hidden="true"><path d="M103.1,295.8 124.0,354.4 132.0,364.9 140.3,375.1 149.0,385.0 158.2,394.5 167.7,403.6 177.6,412.4 187.9,420.9 198.5,429.0 209.6,436.8 221.0,444.2 245.0,458.0 270.6,470.4 303.2,488.0 311.1,478.2 318.8,467.7 326.3,456.7 333.5,445.0 340.6,432.8 354.0,406.5 366.6,377.9 372.6,362.6 384.0,330.4 394.4,295.8 397.1,280.5 401.7,249.8 405.1,219.1 407.5,188.2 408.7,157.3 408.8,126.2 407.7,95.0 406.8,79.4 393.1,62.4 346.2,36.4 322.8,24.0 174.8,147.2Z" fill="#2f6bea"/>
<path d="M322.8,24.0 174.8,147.2 103.1,295.8 124.0,354.4 171.6,313.3 179.5,287.6 188.2,262.8 197.6,238.9 207.6,215.9 218.4,193.8 229.8,172.6 241.9,152.4 254.8,133.1 268.3,114.7 282.5,97.2 297.4,80.6 313.0,64.9 329.2,50.2 346.2,36.4Z" fill="#9cc3ff"/>
<path d="M346.2,36.4 329.2,50.2 313.0,64.9 297.4,80.6 282.5,97.2 268.3,114.7 254.8,133.1 241.9,152.4 229.8,172.6 218.4,193.8 207.6,215.9 197.6,238.9 188.2,262.8 179.5,287.6 171.6,313.3 277.1,398.7 334.5,353.1 343.0,334.9 350.8,316.4 358.0,297.4 364.5,278.0 370.4,258.3 375.6,238.1 380.1,217.6 384.0,196.6 387.1,175.2 389.7,153.5 391.5,131.3 392.7,108.8 393.3,85.8 393.1,62.4Z" fill="#0b2f8f"/>
<clipPath id="w"><path d="M346.2,36.4 329.2,50.2 313.0,64.9 297.4,80.6 282.5,97.2 268.3,114.7 254.8,133.1 241.9,152.4 229.8,172.6 218.4,193.8 207.6,215.9 197.6,238.9 188.2,262.8 179.5,287.6 171.6,313.3 277.1,398.7 334.5,353.1 343.0,334.9 350.8,316.4 358.0,297.4 364.5,278.0 370.4,258.3 375.6,238.1 380.1,217.6 384.0,196.6 387.1,175.2 389.7,153.5 391.5,131.3 392.7,108.8 393.3,85.8 393.1,62.4Z" fill="#000"/></clipPath><g clip-path="url(#w)"><path d="M149.4 304.5 Q271.3 362.5 415.4 239.3 L415.4 435.0 L149.4 435.0Z" fill="#4fe3a1"/></g>
</svg>`

const ICON = {
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  question: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.4M12 16.8v.01',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  clock: 'M12 7v5l3 2M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0',
}
const Icon = (d: string) => html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`

const letter = (version: Version) => /-([a-z]+)$/.exec(version.name)?.[1]?.toUpperCase() ?? ''
const title = (version: Version) => version.title || version.name
const short = (version: Version) => [letter(version), title(version)].filter(Boolean).join(', ')
const called = (version: Version) => `Version ${letter(version)}`.trim()
/** What a command calls a version: by its letter, or by its file name when another one in the list has that letter too. */
const byName = (version: Version, list: Version[]) =>
  letter(version) !== '' && list.filter(one => letter(one) === letter(version)).length === 1 ? letter(version) : version.name
/** Text with the file names in it set as code. */
const files = (text: string) => text.split(/([\w./-]*\w\.[a-z]\w{0,4}\b)/).map((part, i) => i % 2 ? html`<code>${part}</code>` : html`${part}`)

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** A date in words. The page is a saved file, so it never says "today". */
const day = (date: string) => {
  const [, year, month, at] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) ?? []
  const name = MONTHS[Number(month) - 1]
  return name === undefined ? date : `${name} ${Number(at)}, ${year}`
}
/** A date in the narrow column of a list: the year shows only when it is not `year`, the year of the newest note. */
const Time = (date: string, year: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) ? html`<time datetime="${date}">${day(date).replace(`, ${year}`, '')}</time>` : html`<time>${date}</time>`

/** What the versions were made from, as their notes say it. */
function Origin(source: string, who = '') {
  const [, commit, from] = /^.* at ([0-9a-f]{7,40})\b(?:, from (.*))?$/.exec(source) ?? []
  const start = who ? `${who} is drawn from ` : 'Drawn from '
  if (commit === undefined) return source !== '' && html` ${start}${files(source)}.`
  // Words after the files, such as "with invented orders", come after the commit.
  const [names, ...rest] = (from ?? 'the project').split(/, (?=with )/)
  return html` ${start}${files(names!)}, at commit <code>${commit}</code>${rest.map(one => `, ${one}`).join('')}.`
}

const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']
function Intro(versions: Version[], hasTossed: boolean) {
  const open = versions.filter(one => one.verdict === 'none').length
  const picked = versions.filter(one => one.verdict === 'chosen')
  const count = COUNTS[versions.length] ?? String(versions.length)
  const state = picked.length > 0 ? `You picked version ${picked.map(letter).join(' and ')}.`
    : versions.length === 1 ? (open === 1 ? (hasTossed ? 'One version open.' : 'One version so far.') : 'One version, out of date.')
      : open === versions.length ? `${count} versions, ${versions.length === 2 ? 'both' : 'all'} open.` : `${count} versions, ${open} open.`
  const sources = new Set(versions.map(one => one.source))
  return html`<p>${state}${sources.size === 1 ? Origin(versions[0]!.source) : versions.map(one => html`${Origin(one.source, called(one))}`)}</p>`
}

const Verdict = (version: Version) => {
  if (version.verdict === 'chosen') return html`<p class="pick">${Icon(ICON.check)}<span><b>Chosen${version.decided && ` on ${day(version.decided)}`}</b>${version.why}</span></p>`
  return version.verdict === 'outdated' && html`<p class="pick">${Icon(ICON.clock)}<span><b>Outdated${version.decided && ` since ${day(version.decided)}`}</b>${files(version.why)}</span></p>`
}

/** The page of a version in a sandboxed frame, which can fill the window. `back` is where "Close" leads. */
const Frame = (version: Version, isAway = false) => version.frame !== undefined && html`
      <div class="frame${isAway && ' away'}" id="full-${version.name}"><p class="full"><b>${called(version)}: ${title(version)}</b><span>${LABEL.page}</span><a href="#v-${version.name}">Close</a></p><iframe title="Preview of ${called(version)}, ${title(version)}" sandbox="allow-scripts" srcdoc="${version.frame}"></iframe></div>`

/** How to try a version in code. The page cannot notice when it stops, so the way to start it is there in any case. */
const Run = (version: Version, list: Version[]) => {
  const start = html`<code>Use the building skill to start version ${byName(version, list)}</code>`
  return html`<p class="run">${version.address
    ? html`<a href="${version.address}" target="_blank" rel="noopener noreferrer">Open the running version<span class="vh"> ${letter(version)}</span></a> It was running when this page was written. If the link does not open, say ${start}`
    : html`${version.address === '' ? 'It may be running, but it did not answer when this page was written. To start it again' : 'Lucid did not find it running when this page was written. To try it'}, say ${start}`}</p>`
}

const Card = (version: Version, _: number, list: Version[]) => html`
    <article class="v${version.frame === undefined && ' bare'}" aria-labelledby="v-${version.name}">
      <div class="name"><i aria-hidden="true">${letter(version)}</i><h2 id="v-${version.name}" tabindex="-1"><span class="vh">${called(version)}: </span>${title(version)}</h2><p>${version.text}</p></div>
      ${Verdict(version)}${Frame(version)}
      <div class="foot">${version.frame === undefined
        ? html`<p class="reach q">${Icon(ICON.question)}<span>${LABEL[version.reach]}</span></p>${Run(version, list)}`
        : html`<p class="reach">${Icon(ICON.folder)}<span>${LABEL.page}</span></p><a href="#full-${version.name}">Fill the window<span class="vh"> with ${called(version)}</span></a>`}</div>
    </article>`

/** An earlier version by its name. The link opens it here and not its file, where it could move the tab to an address. */
const Name = (version: Version) => version.frame === undefined
  ? html`<span id="v-${version.name}">${short(version)}</span>` : html`<a id="v-${version.name}" href="#full-${version.name}">${short(version)}</a>`

const STATE = { none: 'Still open: ', chosen: 'Chosen: ', outdated: '', rejected: '' }
function Earlier({ question, versions }: Gallery['questions'][number], year: string) {
  const lines = (['chosen', 'none', 'outdated'] as const).map(verdict => versions.filter(one => one.verdict === verdict)).filter(some => some.length > 0)
  return html`
    <li><h3>${question}</h3><div>${lines.map(some => html`<p>${STATE[some[0]!.verdict]}${some.map((one, i) => html`${i > 0 && ' or '}${Name(one)}`)}</p>${some[0]!.verdict === 'outdated' && html`<p class="old">${Icon(ICON.clock)}<span>Outdated. ${files(some.at(-1)!.why)}</span></p>`}`)}</div>${Time(versions.map(one => one.updated).sort().at(-1)!, year)}</li>`
}

/** What works in the chat for the question on top. */
function Say(versions: Version[]) {
  const open = versions.filter(one => one.verdict === 'none')
  const [picked, second] = versions.filter(one => one.verdict === 'chosen')
  if (picked ? second : open.length === 0) return false
  const at = letter(open.at(-1) ?? picked!)
  const out = byName(open[0] ?? picked!, versions)
  const lines = picked ? [[`Use the building skill to use version ${byName(picked, versions)} in my project`, `builds ${picked.frame === undefined ? 'it new in your project' : 'the real page'}, and asks before it merges`]]
    : open.length === 1 ? [['“show me another way”', 'puts a second version beside this one']]
    : [[`“${at}, because …”`, `picks ${at} and keeps your reason`], [`Use the workspace skill to set version ${out} aside`, `keeps ${out} for later${open.every(one => one.frame === undefined) ? ', and makes room for another one' : ''}`]]
  return html`
  <section class="say" aria-labelledby="say"><h2 id="say">Say in the chat</h2><dl>${lines.map(([say, does]) => html`<div><dt>${say!}</dt><dd>${does!}</dd></div>`)}</dl></section>`
}

export function page({ mission, questions, aside, problems }: Gallery): string {
  const [first, ...others] = questions
  const year = [...questions.flatMap(one => one.versions), ...aside].map(one => /^\d{4}(?=-\d{2}-\d{2}$)/.exec(one.updated)?.[0] ?? '').sort().at(-1) ?? ''
  const isEmpty = questions.length + aside.length === 0
  return html`<!doctype html>
${new Html(MARK)}
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${RULE}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${mission}: Mission gallery</title>
<style>
${new Html(CSS)}</style>
</head>
<body>
${others.length > 0 && html`<a class="skip" href="#older">Skip the previews</a>`}
<header class="bar">${new Html(GEM)}<b>Lucid</b><span>${mission}</span></header>
<main>${isEmpty && html`
  <div class="top"><h1>Nothing here yet</h1></div>`}${first !== undefined && html`
  <div class="top"><h1>${first.question}</h1>${Intro(first.versions, aside.some(one => one.question === first.question))}</div>
  <div class="versions${first.versions.length === 1 && ' one'}">${first.versions.map(Card)}
  </div>${Say(first.versions)}`}${others.length > 0 && html`
  <section class="list older" aria-labelledby="older"><h2 id="older" tabindex="-1">Earlier questions</h2><ul>${others.map(one => Earlier(one, year))}
  </ul></section>`}${aside.length > 0 && html`
  <section class="list" aria-labelledby="aside"><h2 id="aside">Set aside</h2><ul>${aside.map(one => html`
    <li><h3>${Name(one)}</h3><p>${one.question}${one.why !== '' && html`<br>${one.why}`}<br>To get it back, say <code>Use the workspace skill to bring version ${byName(one, aside)} back</code></p>${Time(one.decided || one.updated, year)}</li>`)}
  </ul></section>`}${problems.length > 0 && html`
  <section class="list" aria-labelledby="problems"><h2 id="problems">Not shown</h2><ul>${problems.map(one => html`
    <li><p>${one}</p></li>`)}
  </ul></section>`}
  <p class="note">${WARNING}</p>${[...others.flatMap(one => one.versions), ...aside].map(one => Frame(one, true))}
</main>
</body>
</html>
`.text
}
