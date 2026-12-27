import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { landing } from './pages.tsx'
import { search } from './search.ts'
import { suite } from './suite.ts'

// A plugin where the Skill Domain `notes` has two Front Doors: its main one, `notes`, and the extra one, `memo`. By name, `memo` comes first.
const root = mkdtempSync(join(tmpdir(), 'inventory-doors-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const LAYERS = '- id: top\n  layer: 2\n  concern: The apex.\n  status: active\n- id: notes\n  layer: 1\n  concern: Pages that are kept.\n  card: Keep a page.\n  doors:\n    - name: memo\n      concern: Envelopes for somebody else.\n      card: Post a letter.\n  status: active\n'
const skill = (name: string, body = 'Body.', front = '') => ({ [`skills/${name}/SKILL.md`]: `---\nname: ${name}\ndescription: ${name} works.\n${front}---\n${body}\n` })
for (const [path, text] of Object.entries({
  '.claude-plugin/plugin.json': '{ "name": "kit" }', 'layers.yaml': LAYERS,
  ...skill('top', '| send | `kit:memo` |\n| cheat | `kit:memo-draft-letter` |'),
  ...skill('notes', '| keep a page | `kit:notes-draft-page` |\n| send a letter | `kit:memo` |'), ...skill('notes-draft-page', 'Body.', 'user-invocable: false\n'),
  ...skill('memo', '| write a letter | `kit:memo-draft-letter` |'), ...skill('memo-draft-letter', 'Use `kit:notes-draft-page`.', 'user-invocable: false\n'),
})) { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text) }

const found = suite(root)
const of = (id: string) => found.nodes.find(node => node.id === id)!

test('the skills of an extra Front Door are in the group of its Skill Domain, which stays one group', () => {
  expect(found.nodes.map(node => `${node.id} ${node.domain} ${node.kind}`).sort()).toEqual([
    'memo notes door', 'memo-draft-letter notes internal', 'notes notes door', 'notes-draft-page notes internal', 'top top door',
  ])
  expect(found.domains.map(domain => `${domain.id} ${domain.layer}`)).toEqual(['notes 1', 'top 2'])
  expect(found.domains[0]).toMatchObject({ text: 'notes works.', concern: 'Pages that are kept.', warnings: [] })
})

test('the group names the commands of its extra Front Doors, for its one card in the overview', () => {
  expect(found.domains.map(domain => domain.also)).toEqual([['/kit:memo'], undefined])
})

test('an extra Front Door routes, has its situations and its own concern, and may be linked to from a higher Layer', () => {
  expect(of('memo')).toMatchObject({ asks: ['write a letter'], concern: 'Envelopes for somebody else.' })
  expect(of('notes').concern).toBeUndefined()
  expect(found.edges).toContainEqual({ a: 'memo', b: 'memo-draft-letter', k: 'routes' })
  expect(found.edges.filter(edge => edge.breaks).map(edge => `${edge.a} ${edge.b}`)).toEqual(['top memo-draft-letter'])
})

test('the search finds an extra Front Door by its own concern, and not by that of the main one', () => {
  expect(search(found.nodes, found.domains, 'envelopes').map(node => node.id)).toEqual(['memo'])
  expect(search(found.nodes, found.domains, 'kept').map(node => node.id)).toEqual(['notes'])
})

test('a Front Door says what its card in the Layer Registry says, and without one what its description says', () => {
  expect(['notes', 'memo', 'top', 'memo-draft-letter'].map(id => of(id).card)).toEqual(['Keep a page.', 'Post a letter.', undefined, undefined])
  const page = landing(found)
  expect(page).toContain('>/kit:notes</a></dt><dd>Keep a page.</dd>')
  expect(page).toContain('>/kit:memo</a></dt><dd>Post a letter.</dd>')
  for (const text of ['notes works.', 'memo works.']) expect(page).not.toContain(text)
  expect(page).toContain('<p class="e-more">top works.</p>')
})

test('the search finds a Front Door by the words on its card', () => {
  expect(search(found.nodes, found.domains, 'post').map(node => node.id)).toEqual(['memo'])
})

test('the landing page shows both commands under the Skill Domain, the main one first', () => {
  const shown = [...landing(found).matchAll(/<dt><a href="[^"]+">([^<]+)<\/a>/g)].map(match => match[1]!)
  expect(shown).toEqual(['/kit:notes', '/kit:memo', '/kit:top'])
})

test('a list of doors that is not one leaves the map as it is without them', () => {
  for (const doors of ['memo', '[1, null, { name: 2 }]']) {
    writeFileSync(join(root, 'layers.yaml'), LAYERS.replace(/doors:\n(?: {4}.*\n)+/, `doors: ${doors}\n`))
    const { domains, warnings } = suite(root)
    expect(warnings).toEqual([])
    expect(domains.map(domain => domain.id).sort()).toEqual(['memo', 'notes', 'top'])
  }
})
