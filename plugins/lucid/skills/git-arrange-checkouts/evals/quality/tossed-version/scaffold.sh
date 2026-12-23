#!/usr/bin/env bash
# The fixture: two worktrees whose branches are not merged.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
git -C shop commit -q --allow-empty -m "Start"
for one in a b; do
  git -C shop worktree add -q -b "late-orders-$one" "../tree-$one"
  echo "$one" > "tree-$one/page.txt"
  git -C "tree-$one" add -A
  git -C "tree-$one" commit -q -m "Make version $one"
done
