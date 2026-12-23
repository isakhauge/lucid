#!/usr/bin/env bash
# The fixture: a finished Mission with a page, and a tossed version whose branch is still in the repo.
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
git -C shop worktree remove "../$at/shop"
cat > "$at/mission.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
---
# Late orders are easy to spot

## Repos

- $PWD/shop, branch \`main\`
- $PWD/shop, branch \`late-orders-a\`, worktree $PWD/$at/shop. Removed on 2026-12-22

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

- 2026-12-22: Rejected, because the list loses its order
- 2026-12-22: Branch late-orders-a at $commit, worktree removed
EOT
sed -i.bak "s/^verdict: none/verdict: rejected/; s/^status: open/status: done/" "$at/artifacts/late-orders-a.md"
rm "$at/artifacts/late-orders-a.md.bak"
cat > "$at/artifacts/late-orders-b.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
question: How should the orders page show late orders?
verdict: none
source: a made-up orders page
---
# A red mark on the row

On a page with four orders.
EOT
echo '<!doctype html><title>Mockup: Orders</title><h1>Orders</h1><p>A red mark on the row</p>' > "$at/artifacts/late-orders-b.html"
