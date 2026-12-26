#!/usr/bin/env bash
# The fixture: the branch of the one open Mission was merged into main outside Lucid, and its worktree is still there.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
git -C shop commit -q --allow-empty -m "Start"
mkdir -p .lucid/missions/late-orders
git -C shop worktree add -q -b late-orders "$PWD/.lucid/missions/late-orders/shop"
echo "red" > .lucid/missions/late-orders/shop/mark.txt
git -C .lucid/missions/late-orders/shop add mark.txt
git -C .lucid/missions/late-orders/shop commit -q -m "Mark late orders"
git -C shop merge -q --no-ff -m "Merge late-orders" late-orders
cat > .lucid/missions/late-orders/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: merge the pull request of late-orders
---

# Late orders are easy to spot

## Repos

- $PWD/shop, branch \`late-orders\`, worktree $PWD/.lucid/missions/late-orders/shop

## Log

- 2026-01-10: built and committed on late-orders
EOF
