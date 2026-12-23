#!/usr/bin/env bash
# The fixture: two open versions, and a request that fits both.
set -euo pipefail
at=.lucid/missions/late-orders
mkdir -p "$at/artifacts"
cat > "$at/mission.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
---
# Late orders are easy to spot

## Repos

- none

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
source: a made-up orders page
---
# Late orders first

On a page with four orders.
EOT
echo '<!doctype html><title>Mockup: Orders</title><h1>Orders</h1><p>Late orders first</p>' > "$at/artifacts/late-orders-a.html"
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
