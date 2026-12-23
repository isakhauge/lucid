// The look of the gallery: all of its markup, its styles and its fixed texts. gallery.ts finds what to show.
// The page runs no script, and every value from a note goes through html``, which shows it as text.
import { RULE, type Gallery, type Version } from './gallery.ts'

/** What a version can reach. Each has to be true in harness/test/gallery-browser.test.ts. */
export const LABEL = {
  page: 'Only in this Mission. Internet requests blocked.',
  none: 'Not checked.',
}
/** Always in sight, because the label alone would claim more than holds. */
export const WARNING = 'A page made to get around the block could still reach the internet.'
/** By this line the script knows a gallery that it wrote. */
export const MARK = '<!-- Written by Lucid from the notes in this folder. Changes here are lost. -->'

class Html { constructor(readonly text: string) {} }
type Value = Html | Html[] | string | false
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const plain = (value: Value): string =>
  value === false ? '' : value instanceof Html ? value.text : Array.isArray(value) ? value.map(plain).join('')
    : value.replace(/[&<>"']/g, c => ESC[c]!)
const html = (parts: TemplateStringsArray, ...values: Value[]) =>
  new Html(parts.reduce((out, part, i) => out + plain(values[i - 1]!) + part))

const CSS = `
:root{color-scheme:light dark;--foot:36px;
 --ground:light-dark(#FBFBFD,#16181D);--card:light-dark(#FFFFFF,#1F2228);--fill:light-dark(#F0F0F3,#2B2F36);
 --ink:light-dark(#1D1D1F,#F5F5F7);--muted:light-dark(#5E5E63,#A1A1A6);--line:light-dark(#D2D2D7,#4B515C);
 --hair:light-dark(#E8E8ED,#2B2F36);--blue:light-dark(#0A66D8,#4C9BFF)}
*{box-sizing:border-box}
body{margin:0;background:var(--ground);color:var(--ink);font:14px/1.5 Inter,system-ui,sans-serif}
main{max-width:1280px;margin:0 auto;padding:48px 32px 96px}
h1,h2,h3,p{margin:0}
h1{font-size:15px;font-weight:600;color:var(--muted)}
h2{margin:8px 0 24px;font-size:26px;line-height:32px;font-weight:600;letter-spacing:-0.02em;text-wrap:balance}
h3{font-size:15px;font-weight:600}
a{color:var(--blue);text-decoration:none}a:hover{text-decoration:underline}a:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.top{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:24px}
.v{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.v iframe{display:block;width:100%;height:480px;border:0;border-bottom:1px solid var(--hair);background:#fff}
.about{padding:16px;display:grid;gap:8px}
.head{display:flex;gap:12px;align-items:baseline;justify-content:space-between}
.small{font-size:12px;color:var(--muted)}
.mark{font-size:12px;font-weight:600;padding:2px 8px;border-radius:8px;background:var(--fill)}
.close{display:none}
.v:target{position:fixed;inset:0 0 var(--foot);z-index:1;border:0;border-radius:0}
:root:has(.v:target){overflow:hidden}
.v:target iframe{flex:1;height:auto;order:2;border:0}
.v:target .about{order:1;padding:12px 16px}.v:target .close{display:inline}.v:target .open,.v:target .more{display:none}
.v.away:not(:target){display:none}
.rest{margin-top:56px;border-top:1px solid var(--hair);padding-top:24px}
.rest h2{font-size:17px;line-height:24px;margin:0 0 12px}
.rest ul{list-style:none;margin:0 0 24px;padding:0;display:grid;gap:12px}
footer{position:fixed;inset:auto 0 0;z-index:2;height:var(--foot);display:grid;place-items:center;padding:0 16px;text-align:center;background:var(--card);border-top:1px solid var(--hair)}
`

const LETTER = /-([a-z]+)$/
const letter = (version: Version) => LETTER.exec(version.name)?.[1]?.toUpperCase() ?? ''
const titled = (version: Version) => [letter(version), version.title].filter(Boolean).join(': ') || version.name
const MARKS = { none: '', chosen: 'Chosen', rejected: 'Set aside', outdated: 'Outdated' }

/** One version with its page in a sealed frame. `away` keeps it out of sight until its link is followed. */
const Card = (version: Version, isAway = false) => html`
<article class="v${isAway && ' away'}" id="${version.name}">
  ${version.frame !== undefined && html`<iframe title="${titled(version)}" sandbox="allow-scripts" srcdoc="${version.frame}"></iframe>`}
  <div class="about">
    <div class="head"><h3>${titled(version)} ${MARKS[version.verdict] !== '' && html`<span class="mark">${MARKS[version.verdict]}</span>`}</h3>
    ${version.frame !== undefined && html`<span><a class="open" href="#${version.name}">Open large</a><a class="close" href="#">Close</a></span>`}</div>
    <p class="more">${version.text}</p>
    ${version.reason !== '' && html`<p class="more">${version.reason}</p>`}
    <p class="small">${version.frame === undefined ? LABEL.none : LABEL.page}</p>
    <p class="small more">${[version.source && `As of ${version.source}`, version.updated].filter(Boolean).join(' · ')}</p>
  </div>
</article>`

const Row = (version: Version) => html`
<li>${version.frame === undefined ? html`<b>${titled(version)}</b>` : html`<a href="#${version.name}">${titled(version)}</a>`}
<span class="small">${[MARKS[version.verdict], version.updated].filter(Boolean).join(' · ')}</span>
<p class="small">${version.reason || version.text}</p></li>`

export function page({ goal, questions, aside, problems }: Gallery): string {
  const [first, ...others] = questions
  const isEmpty = questions.length + aside.length === 0
  return html`<!doctype html>
${new Html(MARK)}
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${RULE}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${goal || 'Gallery'}</title>
<style>${new Html(CSS)}</style>
</head>
<body>
<main>
<h1>${goal}</h1>
${isEmpty && html`<h2>Nothing here yet</h2>`}
${first !== undefined && html`<section><h2>${first.question}</h2><div class="top">${first.versions.map(one => Card(one))}</div></section>`}
${others.length > 0 && html`<section class="rest">${others.map(one => html`<h2>${one.question}</h2><ul>${one.versions.map(Row)}</ul>`)}</section>`}
${aside.length > 0 && html`<section class="rest"><h2>Set aside</h2><ul>${aside.map(Row)}</ul></section>`}
${problems.length > 0 && html`<section class="rest"><h2>Not shown</h2><ul>${problems.map(one => html`<li>${one}</li>`)}</ul></section>`}
${[...others.flatMap(one => one.versions), ...aside].filter(one => one.frame !== undefined).map(one => Card(one, true))}
</main>
<footer class="small">${WARNING}</footer>
</body>
</html>
`.text
}
