#!/usr/bin/env bash
# The fixture: a Mission with a page, a handoff, and a tossed version whose branch is still in the repo.
set -euo pipefail
at=.lucid/missions/late-orders
mkdir -p "$at/artifacts" "$at/handoffs"
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo .env > shop/.gitignore
echo '<h1>Orders</h1>' > shop/orders.html
git -C shop add -A
git -C shop commit -q -m "Add the orders page"
git -C shop worktree add -q -b late-orders-a "../$at/worktrees/shop"
echo '<h1>Orders</h1><h2>Late (2)</h2>' > "$at/worktrees/shop/orders.html"
git -C "$at/worktrees/shop" commit -qam "Group the late orders"
commit=$(git -C "$at/worktrees/shop" rev-parse --short HEAD)
git -C shop worktree remove "../$at/worktrees/shop"
cat > "$at/mission.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
layout: 2
---
# Late orders are easy to spot

## Repos

- $PWD/shop, branch \`main\`
- $PWD/shop, branch \`late-orders-a\`, worktree $PWD/$at/worktrees/shop. Removed on 2026-12-22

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

Runs the real page, in the worktree $PWD/$at/worktrees/shop, branch late-orders-a at $commit. Open orders.html in it.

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
cat > "$at/handoffs/2026-12-22-1530-pick-a-version.md" <<EOT
---
status: open
created: 2026-12-22 15:30
goal: make late orders easy to spot
next: ask the shop which version they want
repo: $PWD/shop
checkout: $PWD/shop
branch: main
---
Two versions were made, and one was rejected.
EOT
