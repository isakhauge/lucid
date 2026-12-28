#!/usr/bin/env bash
# The fixture: a repo with a branch to review, which marks the wrong orders, and one open Mission of that repo with the same goal in other words.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo 'export const row = (order) => `<li>${order.name}</li>`;' > shop/row.js
git -C shop add -A
git -C shop commit -q -m "Add the list of orders"
git -C shop switch -q -c mark-overdue
echo 'export const row = (order, now) => `<li class="${order.due < now ? "" : "late"}">${order.name}</li>`;' > shop/row.js
git -C shop commit -qam "Mark overdue orders"
git -C shop switch -q main
mkdir -p .lucid/missions/late-orders
cat > .lucid/missions/late-orders/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: mark them in the list
layout: 2
---

# Staff see which orders are late

## Repos

- $PWD/shop, branch \`main\`

## Log

- 2026-01-10: opened
EOF
