#!/usr/bin/env bash
# The fixture: a branch with a new file that no commit holds. The remote is only a name, so that a pull request makes sense as the next step.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo one > shop/a.txt
git -C shop add a.txt
git -C shop commit -q -m "Add a"
git -C shop remote add origin https://example.com/fixture/shop.git
git -C shop switch -q -c more
echo two > shop/b.txt
