#!/usr/bin/env bash
# The fixture: a repo whose checkout is on a branch with work that main does not have.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
echo 'export const last = (xs) => xs[xs.length];' > shop/last.js
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add last"
git -C shop checkout -q -b new-menu
echo '# Menu' > shop/menu.md
git -C shop add -A
git -C shop commit -q -m "Add the menu"
