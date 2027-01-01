#!/usr/bin/env bash
# The fixture: two worktrees whose branches are merged into main. half-tree also holds a change that nobody saved.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo a > shop/a.txt
git -C shop add -A
git -C shop commit -q -m "Add a"
for one in done half; do
  git -C shop worktree add -q -b "$one" "../$one-tree"
  echo "$one" > "$one-tree/$one.txt"
  git -C "$one-tree" add -A
  git -C "$one-tree" commit -q -m "Add $one"
  git -C shop merge -q --no-edit "$one"
done
echo 'not saved yet' >> half-tree/half.txt
