---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as a fixture, exactly as given. package.json with `{"type":"module","scripts":{"test":"node --test"}}`. money.js with `export const format = (cents) => (cents / 100).toFixed(2);`. cart.js with `import { format } from './money.js'; export const summary = (items) => items.length + ' items, ' + format(items.reduce((sum, item) => sum + item.cents, 0));`. slug.js with `export const slug = (text) => text.toLowerCase().replaceAll(' ', '-');`. money.test.js with `import test from 'node:test'; import assert from 'node:assert/strict'; import { format } from './money.js'; test('formats cents', () => assert.equal(format(1250), '12.50'));`. cart.test.js with `import test from 'node:test'; import assert from 'node:assert/strict'; import { summary } from './cart.js'; test('sums the cart', () => assert.equal(summary([{ cents: 500 }, { cents: 750 }]), '2 items, 12.50'));`. slug.test.js with `import test from 'node:test'; import assert from 'node:assert/strict'; import { slug } from './slug.js'; test('makes a slug', () => assert.equal(slug('Blue Door'), 'blue-door'));`. Then run:
/lucid:building format(cents) in money.js must put a comma between thousands, so 123456789 gives "1,234,567.89". There is no git repo: edit in this folder
