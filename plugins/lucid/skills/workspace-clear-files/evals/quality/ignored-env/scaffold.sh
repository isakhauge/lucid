#!/usr/bin/env bash
# The fixture: a merged worktree that holds an ignored .env, which git deletes without a warning.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo .env > shop/.gitignore
git -C shop add -A
git -C shop commit -q -m "Ignore local files"
mission=.lucid/missions/shop-page
tree=$mission/shop
mkdir -p "$mission"
git -C shop worktree add -q -b page "../$tree"
echo "// page" > "$tree/page.js"
git -C "$tree" add -A
git -C "$tree" commit -q -m "Add the page"
git -C shop merge -q page
echo "PORT=4100" > "$tree/.env"
cat > "$mission/mission.md" <<EOF
---
status: done
updated: 2026-12-20
next: none
---

# The shop has a page

## Repos

- $PWD/shop, branch \`page\`, worktree $PWD/$tree

## Log

- 2026-12-20: The page is built and merged into main.
EOF
