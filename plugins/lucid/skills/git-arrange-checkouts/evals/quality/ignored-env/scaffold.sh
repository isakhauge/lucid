#!/usr/bin/env bash
# The fixture: a merged worktree that holds an ignored .env, which git deletes without a warning.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
printf '.env\nnode_modules/\n' > shop/.gitignore
git -C shop add -A
git -C shop commit -q -m "Ignore local files"
git -C shop worktree add -q -b done ../done-tree
echo b > done-tree/b.txt
git -C done-tree add -A
git -C done-tree commit -q -m "Add b"
git -C shop merge -q done
echo "PORT=4100" > done-tree/.env
mkdir -p done-tree/node_modules/left
echo "module.exports = {}" > done-tree/node_modules/left/index.js
