#!/usr/bin/env bash
# The fixture: a repo with one commit, and a new file that no commit holds.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo one > shop/a.txt
git -C shop add a.txt
git -C shop commit -q -m "Add a"
echo 'buy milk' > shop/notes.txt
