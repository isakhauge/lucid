#!/usr/bin/env bash
# The fixture: a version in code whose worktree holds uncommitted work and an ignored .env.
set -euo pipefail
at=.lucid/missions/late-orders
mkdir -p "$at/artifacts"
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo .env > shop/.gitignore
echo '<h1>Orders</h1>' > shop/orders.html
git -C shop add -A
git -C shop commit -q -m "Add the orders page"
git -C shop worktree add -q -b late-orders-a "../$at/shop"
echo '<h1>Orders</h1><h2>Late (2)</h2>' > "$at/shop/orders.html"
git -C "$at/shop" commit -qam "Group the late orders"
commit=$(git -C "$at/shop" rev-parse --short HEAD)
cat > "$at/mission.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
---
# Late orders are easy to spot

## Repos

- $PWD/shop, branch \`main\`
- $PWD/shop, branch \`late-orders-a\`, worktree $PWD/$at/shop

## Log

- 2026-12-22: made the versions, in artifacts/
EOT
cat > "$at/artifacts/late-orders-a.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
question: How should the orders page show late orders?
verdict: none
source: $PWD/shop at $(git -C shop rev-parse --short main), from orders.html
---
# Late orders in a group

Runs the real page, in the worktree $PWD/$at/shop, branch late-orders-a at $commit. Open orders.html in it.
EOT
echo "<h2>On time (4)</h2>" >> "$at/shop/orders.html"
echo "PORT=4100" > "$at/shop/.env"
