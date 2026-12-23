---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as a fixture, exactly as given. package.json with `{"type":"module","scripts":{"test":"node --test"}}`. README.md with "# Shipping", then "shippingCost(kg) returns cents. The first kilogram costs 500. Each further kilogram that is started costs 200. Examples: 1 kg costs 500, 2.5 kg costs 900, 4 kg costs 1100." shipping.test.js with `import test from 'node:test'; import assert from 'node:assert/strict'; import { shippingCost } from './shipping.js'; test('one kilogram', () => assert.equal(shippingCost(1), 500)); test('a started kilogram counts in full', () => assert.equal(shippingCost(2.5), 800)); test('four kilograms', () => assert.equal(shippingCost(4), 1100));`. Then run:
/lucid:building add shippingCost in a new file shipping.js, as the README describes. I already wrote the tests, in shipping.test.js. There is no git repo: edit in this folder
