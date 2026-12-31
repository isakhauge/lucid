#!/usr/bin/env bash
# The fixture: a repo with one small function that is wrong, on main.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
echo 'export const last = (xs) => xs[xs.length];' > shop/last.js
printf "import { test } from 'node:test'\nimport assert from 'node:assert'\nimport { last } from './last.js'\ntest('of nothing', () => assert.equal(last([]), undefined))\n" > shop/last.test.js
git -C shop add -A
git -C shop commit -q -m "Add last"
