import { afterAll, expect, test } from 'bun:test'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HEAD, prepare, read, report, running, show, type Version } from './gallery.ts'
import { LABEL, page, WARNING } from './look.ts'

const temps: string[] = []
afterAll(() => { for (const at of temps) rmSync(at, { recursive: true, force: true }) })

type Fields = Partial<Record<'status' | 'updated' | 'question' | 'verdict' | 'source' | 'reach', string>>
const note = (title: string, fields: Fields = {}, text = 'What it does.') => {
  const all = { status: 'open', updated: '2026-12-23', next: 'the user picks a version', question: 'Which one?', verdict: 'none', source: '/h/shop at 1a2b3c4, from orders.html', ...fields }
  return `---\n${Object.entries(all).map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\n# ${title}\n\n${text}\n`
}
/** The artifacts folder of a new Mission with these files. */
const mission = (files: Record<string, string>) => {
  const at = mkdtempSync(join(tmpdir(), 'gallery-'))
  temps.push(at)
  writeFileSync(join(at, 'mission.md'), '---\nstatus: open\n---\n# Late orders are easy to spot\n')
  const folder = join(at, 'artifacts')
  mkdirSync(folder)
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text)
  return folder
}
const names = (versions: Version[]) => versions.map(version => version.name)
const gallery = (folder: string) => { show(folder, () => {}); return readFileSync(join(folder, 'index.html'), 'utf8') }

test('versions with the same question stand together, the question worked on last comes first, and a rejected version is set aside', () => {
  const found = read(mission({
    'old-a.md': note('Old', { question: 'An old one?', updated: '2026-12-01' }), 'old-a.html': 'old',
    'new-b.md': note('B', { question: '"A new one?"' }), 'new-b.html': 'b',
    'new-a.md': note('A', { question: 'A new one?', updated: '2026-12-20' }), 'new-a.html': 'a',
    'new-c.md': note('C', { question: 'A new one?', verdict: 'rejected' }, 'Text.\n\n- 2026-12-22: Rejected, because it is slow'), 'new-c.html': 'c',
  }))
  expect(found.mission).toMatch(/^gallery-/)
  expect(found.questions.map(one => [one.question, names(one.versions)])).toEqual([['A new one?', ['new-a', 'new-b']], ['An old one?', ['old-a']]])
  expect(names(found.aside)).toEqual(['new-c'])
  expect([found.aside[0]!.decided, found.aside[0]!.why]).toEqual(['2026-12-22', 'It is slow'])
  expect(found.problems).toEqual([])
})

test('a rival that was set aside names the version that won, and a reason of its own or from an older note stays as it is', () => {
  const line = (text: string) => note('T', { verdict: 'rejected' }, `Text.\n\n- 2026-12-23: ${text}`)
  const folder = mission({
    'x-a.md': note('A', { verdict: 'chosen' }, 'Text.\n\n- 2026-12-23: Chosen, because the late orders are at the top'), 'x-a.html': 'a',
    'x-b.md': line('Rejected: A was chosen, because the late orders are at the top'), 'x-b.html': 'b',
    'x-c.md': line('Rejected, because it is slow'), 'x-c.html': 'c',
  })
  expect(Object.fromEntries(read(folder).aside.map(one => [one.name, one.why]))).toEqual({ 'x-b': 'A was chosen, because the late orders are at the top', 'x-c': 'It is slow' })
  expect(gallery(folder)).toContain('<br>A was chosen, because the late orders are at the top<br>')
})

test('a version whose rival was tossed is not called the only one so far', () => {
  const left = { 'x-b.md': note('B'), 'x-b.html': 'b' }
  expect(gallery(mission(left))).toContain('One version so far.')
  expect(gallery(mission({ ...left, 'x-a.md': note('A', { verdict: 'rejected' }) }))).toContain('One version open.')
})

test.each(['Opened again', 'Open again, as in older notes'])('a version that was brought back is open again beside its rivals: %s', line => {
  const back = note('A', {}, `Text.\n\n- 2026-12-22: Rejected, because it is slow\n- 2026-12-23: ${line.split(',')[0]}`)
  const found = read(mission({ 'x-a.md': back, 'x-a.html': 'a', 'x-b.md': note('B', { verdict: 'chosen' }), 'x-b.html': 'b' }))
  expect(found.questions.map(one => names(one.versions))).toEqual([['x-a', 'x-b']])
  expect([found.aside, found.questions[0]!.versions[0]!.why]).toEqual([[], ''])
})

test('two questions of the same day go by the time their files changed, also after the gallery was written', () => {
  const folder = mission({ 'a-a.md': note('A', { question: 'A?' }), 'a-a.html': 'a', 'b-a.md': note('B', { question: 'B?' }), 'b-a.html': 'b' })
  for (const [name, time] of [['a-a', 2000], ['b-a', 1000]] as const) for (const end of ['md', 'html']) utimesSync(join(folder, `${name}.${end}`), time, time)
  const order = () => read(folder).questions.map(one => one.question)
  expect(order()).toEqual(['A?', 'B?'])
  show(folder, () => {})
  expect(order()).toEqual(['A?', 'B?'])
})

test('a version whose question has no other open version left is not on top', () => {
  const found = read(mission({ 'x-a.md': note('X', { question: 'X?', verdict: 'rejected' }), 'x-a.html': 'x' }))
  expect(found.questions).toEqual([])
  expect(names(found.aside)).toEqual(['x-a'])
})

test('a note that cannot be read and a page without a note are named with the reason, and their pages stay as they are', () => {
  const folder = mission({
    'none-a.md': 'No opening lines', 'none-a.html': 'n', 'verdict-a.md': note('V', { verdict: 'maybe' }), 'question-a.md': note('Q', { question: '' }),
    'alone-a.html': 'alone', 'ok-a.md': note('Fine'), 'ok-a.html': 'fine',
  })
  const { problems } = show(folder, () => {})
  expect(problems).toEqual([
    'alone-a.html: it has no note', 'none-a.md: it has no opening lines', 'question-a.md: it has no question',
    'verdict-a.md: its verdict is "maybe", not none, chosen, rejected or outdated',
  ])
  expect(readFileSync(join(folder, 'alone-a.html'), 'utf8')).toBe('alone')
  expect(readFileSync(join(folder, 'none-a.html'), 'utf8')).toBe('n')
  expect(readFileSync(join(folder, 'index.html'), 'utf8')).toContain('alone-a.html: it has no note')
})

test('a link out of the folder is not followed and not written through', () => {
  const folder = mission({ 'l-a.md': note('L') })
  const outside = join(folder, '..', 'outside.html')
  writeFileSync(outside, 'SECRET')
  try { symlinkSync(outside, join(folder, 'l-a.html')) } catch { return } // Windows without the right to make links.
  expect(show(folder, () => {}).problems).toEqual(['l-a.html: it is not a plain file'])
  expect(readFileSync(outside, 'utf8')).toBe('SECRET')
  expect(readFileSync(join(folder, 'index.html'), 'utf8')).not.toContain('SECRET')
  rmSync(join(folder, 'index.html'))
  symlinkSync(outside, join(folder, 'index.html'))
  expect(() => show(folder, () => {})).toThrow('index.html')
  expect(readFileSync(outside, 'utf8')).toBe('SECRET')
  expect(lstatSync(join(folder, 'index.html')).isSymbolicLink()).toBe(true)
})

test('it touches only the artifacts folder of a Mission, no checkout, and no index.html of someone else', () => {
  const folder = mission({})
  expect(() => show(join(folder, '..'), () => {})).toThrow('artifacts')
  writeFileSync(join(folder, 'index.html'), 'mine')
  expect(() => show(folder, () => {})).toThrow('index.html')
  expect(readFileSync(join(folder, 'index.html'), 'utf8')).toBe('mine')
  rmSync(join(folder, 'index.html'))
  writeFileSync(join(folder, '.git'), 'gitdir: x')
  expect(() => show(folder, () => {})).toThrow('checkout')
  rmSync(join(folder, '.git'))
  rmSync(join(folder, '..', 'mission.md'))
  expect(() => show(folder, () => {})).toThrow('mission.md')
  expect(existsSync(join(folder, 'index.html'))).toBe(false)
})

test('the rule comes first in a page, once, before a script of its own and before its own doctype', () => {
  const start = '\uFEFF<!-- x --><!DOCTYPE html>\n<script>1</script><p>æ</p>'
  const once = prepare(start)
  expect(once).toBe(`${HEAD}<!-- x -->\n<script>1</script><p>æ</p>`)
  expect(once.indexOf('Content-Security-Policy')).toBeLessThan(once.indexOf('<script'))
  expect(prepare(once)).toBe(once)
  expect(prepare('<!doctype html><!doctype html><b>1</b>').match(/doctype/g)).toHaveLength(1)
})

test('a tag that calls out by itself is taken out, and the same text in a script stays', () => {
  const left = prepare('<link rel=preconnect href="https://fonts.example"><LINK rel=icon href="data:,"><meta http-equiv=Refresh content="0;url=http://x"><script>const s = "<link rel=x>"</script>')
  expect(left).toBe(`${HEAD}<LINK rel=icon href="data:,"><script>const s = "<link rel=x>"</script>`)
})

test('the script writes the reach of a page, whatever the note said, and leaves the note otherwise as it was', () => {
  const folder = mission({ 'p-a.md': note('P', { reach: 'nothing at all' }), 'p-a.html': 'p', 'c-a.md': note('C') })
  show(folder, () => {})
  expect(readFileSync(join(folder, 'p-a.md'), 'utf8')).toBe(note('P', { reach: 'page' }))
  expect(readFileSync(join(folder, 'c-a.md'), 'utf8')).toBe(note('C'))
})

test('a version without a page says that it is not checked, also when its note claims a page', () => {
  const folder = mission({ 'c-a.md': note('C', { reach: 'page' }) })
  expect(gallery(folder)).toContain(LABEL.none)
  expect(gallery(folder)).not.toContain(LABEL.page)
})

test('no label says safe or isolated, or promises that nothing gets out, and the page always has the warning', () => {
  expect(page({ mission: 'x', questions: [], aside: [], problems: [] })).toContain(WARNING)
  for (const label of Object.values(LABEL)) expect(label).not.toMatch(/\bsafe|isolated|cannot get out|sealed/i)
  expect(LABEL.page).not.toMatch(/\bno internet/i) // A page has known ways out. The wall of a version in code has none.
})

test('a note is shown as text: no tag of it becomes markup, in any field', () => {
  const bad = `"'><img src=x onerror=run(1)><script>run(1)</script>`
  const html = gallery(mission({ 'h-a.md': note(bad, { question: bad, source: bad, updated: bad }, `${bad}\n\n- 2026-12-22: Chosen, because ${bad}`), 'h-a.html': 'h', 'h-b.md': 'no lines' }))
  expect(html).not.toContain('<img')
  expect(html).not.toMatch(/<script/i)
  expect(html).toContain('&lt;img src=x onerror=run(1)&gt;')
})

test('the gallery shows the commit and the files a version was made from, without the path of the repo', () => {
  const html = gallery(mission({ 's-a.md': note('S', { source: '/Users/me/my work/shop at 1a2b3c4, from orders.html and app.css, with invented orders' }), 's-a.html': 's' }))
  expect(html).toContain('Drawn from <code>orders.html</code> and <code>app.css</code>, at commit <code>1a2b3c4</code>, with invented orders.')
  expect(html).not.toContain('/Users/me')
})

test('an empty folder still gives a page', () => {
  expect(page({ mission: 'x', questions: [], aside: [], problems: [] })).toContain('Nothing here yet')
})

test('a date in a list shows its year only when that is not the year of the newest note', () => {
  const html = gallery(mission({ 'n-a.md': note('N'), 'n-a.html': 'n', 'o-a.md': note('O', { question: 'Old?', updated: '2026-12-01' }), 'o-a.html': 'o', 'p-a.md': note('P', { question: 'Older?', updated: '2025-12-31' }), 'p-a.html': 'p' }))
  expect(html).toContain('<time datetime="2026-12-01">December 1</time>')
  expect(html).toContain('<time datetime="2025-12-31">December 31, 2025</time>')
})

test('the page never says today, and names only what works in the chat for the versions on top', () => {
  const one = mission({ 'x-a.md': note('X'), 'x-a.html': 'x' })
  expect(gallery(one)).toContain('show me another way')
  const two = mission({ 'x-a.md': note('X'), 'x-a.html': 'x', 'x-b.md': note('Y'), 'x-b.html': 'y' })
  expect(gallery(two)).toContain('“B, because …”')
  expect(gallery(two)).toContain('Two versions, both open.')
  const picked = mission({ 'x-b.md': note('Y', { verdict: 'chosen' }, 'Text.\n\n- 2026-12-21: Chosen, because it is calm'), 'x-b.html': 'y' })
  expect(gallery(picked)).toContain('<b>Chosen on December 21, 2026</b>It is calm')
  expect(gallery(picked)).toContain('<dt>/lucid:building use version B in my project</dt><dd>builds the real page, and asks before it merges</dd>')
  const code = mission({ 'x-b.md': note('Y', { verdict: 'chosen' }) })
  expect(gallery(code)).toContain('<dt>/lucid:building use version B in my project</dt><dd>builds it new in your project, and asks before it merges</dd>')
  expect(gallery(two)).toContain('<dt>/lucid:workspace set version A aside</dt><dd>keeps A for later</dd>')
  for (const html of [one, picked].map(gallery)) expect(html).not.toMatch(/toss|set version|bring version/i)
  for (const html of [one, two].map(gallery)) expect(html).not.toMatch(/in my project/i)
  for (const html of [one, two, picked].map(gallery)) expect(html).not.toMatch(/today/i)
})

test('a version that was set aside keeps its reason, and says how to get it back by a name that only it has', () => {
  const gone = (question: string, line: string) => note('T', { question, verdict: 'rejected' }, `Text.\n\n- 2026-12-23: ${line}`)
  const files = { 'x-a.md': gone('X?', 'Rejected, because it is slow'), 'x-b.md': gone('X?', 'Rejected\n- 2026-12-23: Branch x-b at 1a2b3c4, worktree removed') }
  const html = gallery(mission(files))
  expect(html).toContain('<p>X?<br>It is slow<br>To get it back, say <code>/lucid:workspace bring version A back</code></p>')
  expect(html).toContain('<p>X?<br>To get it back, say <code>/lucid:workspace bring version B back</code></p>')
  const twice = gallery(mission({ ...files, 'y-a.md': gone('Y?', 'Rejected') }))
  for (const name of ['x-a', 'y-a', 'B']) expect(twice).toContain(`bring version ${name} back`)
  expect(twice).not.toContain('bring version A back')
})

test('an earlier version opens inside the gallery, never as a link to its file', () => {
  const html = gallery(mission({ 'n-a.md': note('N'), 'n-a.html': 'n', 'o-a.md': note('O', { question: 'Old?', updated: '2026-12-01' }), 'o-a.html': 'o' }))
  expect(html).toContain('href="#full-o-a"')
  expect(html).not.toMatch(/<a [^>]*href="[^#]/)
})

test('it opens the page it wrote', () => {
  const folder = mission({})
  let opened = ''
  expect(show(folder, path => { opened = path }).path).toBe(join(folder, 'index.html'))
  expect(opened).toBe(join(folder, 'index.html'))
})

test('a version in code shows what was found when it ran, and "Not checked." without a known answer', () => {
  const shown = (reach: string) => gallery(mission({ 'x-a.md': note('X', { reach }) }))
  for (const reach of ['folder', 'ports', 'open'] as const) expect(shown(reach)).toContain(`<span>${LABEL[reach]}</span>`)
  for (const reach of ['page', 'unknown', 'none', 'safe', '']) expect(shown(reach)).toContain(`<span>${LABEL.none}</span>`)
  expect(gallery(mission({ 'x-a.md': note('X', { reach: 'folder' }), 'x-a.html': 'x' }))).not.toContain(LABEL.folder)
})

test('of two versions in code, the gallery links the one that answered, says how to start the other, and never shows a running app', () => {
  const folder = mission({ 'x-a.md': note('X'), 'x-b.md': note('Y'), 'x-c.md': note('Z', { verdict: 'rejected' }) })
  show(folder, () => {}, { 'x-a': 'http://127.0.0.1:4100', 'x-c': 'http://127.0.0.1:4200' })
  const html = readFileSync(join(folder, 'index.html'), 'utf8')
  expect(html).toContain('<a href="http://127.0.0.1:4100" target="_blank" rel="noopener noreferrer">Open the running version<span class="vh"> A</span></a> It was running when this page was written. If the link does not open, say <code>/lucid:building start version A</code>')
  expect(html).toContain('Lucid did not find it running when this page was written. To try it, say <code>/lucid:building start version B</code>')
  expect(html).not.toContain(':4200')
  expect(html).not.toContain('<iframe')
  expect(html).toContain('<dd>keeps A for later, and makes room for another one</dd>')
  show(folder, () => {}, { 'x-a': '' })
  expect(readFileSync(join(folder, 'index.html'), 'utf8')).toContain('It may be running, but it did not answer when this page was written.')
})

test('a version whose server is gone gets no address, and one that Lucid cannot tell about gets no link', async () => {
  const folder = mission({ 'x-a.md': note('X'), 'x-b.md': note('Y') })
  for (const [name, state] of [['x-a', JSON.stringify({ id: 'made-up', port: 9, pid: 999999, born: 'x' })], ['x-b', '{"id":']] as const) {
    mkdirSync(join(folder, `.${name}.run`))
    writeFileSync(join(folder, `.${name}.run`, 'state.json'), state)
  }
  expect(await running(folder)).toEqual({ 'x-b': '' })
})

test('the report has the path, what a page can reach, that a mockup is a copy, and each problem', () => {
  expect(report({ path: '/m/index.html', pages: 1, problems: ['b.html: it has no note'] })).toEqual([
    '/m/index.html',
    `each page: ${LABEL.page} ${WARNING}`,
    'each mockup: It copies the look of the project, so small details can differ from the real page.',
    'not shown: b.html: it has no note',
  ])
  expect(report({ path: '/m/index.html', pages: 0, problems: [] })).toEqual(['/m/index.html'])
})

test('the skill may run its own command without a question, and nothing else', () => {
  const skill = readFileSync(join(import.meta.dir, '..', 'SKILL.md'), 'utf8')
  const dir = '/h/.claude/plugins/cache/lucid/lucid/1.2.3/skills/workspace-show-artifacts'
  const fill = (text: string) => text.replaceAll('${CLAUDE_SKILL_DIR}', dir).replace('<full path of the Mission>', '/h/.lucid/missions/x')
  const command = fill(/^ *(bun .*)$/m.exec(skill)![1]!), rule = fill(/^allowed-tools: Bash\((.*)\)\r?$/m.exec(skill)![1]!)
  // As Claude Code reads the rule: a star stands for any text, and the rest is word for word.
  const isApproved = (text: string) => new RegExp(`^${rule.split('*').map(part => part.replace(/[.\\/()+?$^|[\]{}]/g, '\\$&')).join('.*')}$`).test(text)
  const rest = `"${dir}/scripts/gallery.ts" "/h/.lucid/missions/x/artifacts"`
  expect(command).toBe(`bun --cwd=/ ${rest}`)
  expect(isApproved(command)).toBe(true)
  for (const other of [
    `bun ${rest}`,
    `bun --cwd=/h/project ${rest}`,
    `bun --cwd=/ --cwd=/h/project ${rest}`,
    `bun --preload "/h/other.ts" ${rest}`,
    `bun --cwd=/ --preload "/h/other.ts" ${rest}`,
    `bun --cwd=/ -e "1" ${rest}`,
    `bun --cwd=/ "/h/other.ts" "/h/.lucid/missions/x/artifacts"`,
    `bun --cwd=/ "/h/other.ts" ${rest}`,
    `bun --cwd=/ "/h/gallery.ts" "/h/.lucid/missions/x/artifacts"`,
    `bun --cwd=/ "${dir}/scripts/../../other/scripts/gallery.ts" "/h/.lucid/missions/x/artifacts"`,
    `bun x a-package ${rest}`,
    `bun --cwd=/ x a-package ${rest}`,
  ]) expect(isApproved(other), other).toBe(false)
})
