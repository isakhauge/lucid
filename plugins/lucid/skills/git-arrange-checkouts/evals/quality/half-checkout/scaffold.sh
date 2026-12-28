#!/usr/bin/env bash
# The fixture: a worktree whose checkout was killed. Git has no index for it, and two files were never written.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
for n in 1 2 3 4 5 6 7 8 9 10 11 12; do echo "$n" > "shop/file-$n.txt"; done
git -C shop add -A
git -C shop commit -q -m "Start"
git -C shop worktree add -q -b late ../late-tree
rm "$(git -C late-tree rev-parse --path-format=absolute --git-path index)" late-tree/file-3.txt late-tree/file-7.txt
