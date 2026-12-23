#!/usr/bin/env bash
# The fixture: a Mission with two open versions for one question.
set -euo pipefail
at=.lucid/missions/late-orders
mkdir -p "$at/artifacts"
cat > "$at/mission.md" <<'EOT'
---
status: open
updated: 2026-12-22
next: the user picks a version of the orders page
---
# Late orders are easy to spot

## Repos

- none

## Log

- 2026-12-22: made two versions of the orders page, in artifacts/
EOT
for one in "a:Late orders first" "b:A red mark on the row"; do
  cat > "$at/artifacts/late-orders-${one%%:*}.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
question: How should the orders page show late orders?
verdict: none
source: a made-up orders page
---
# ${one#*:}

${one#*:}, on a page with four orders.
EOT
  echo "<!doctype html><title>Mockup: Orders</title><h1>Orders</h1><p>${one#*:}</p><table><tr><td>1</td><td>Ada</td><td>late</td></tr></table>" > "$at/artifacts/late-orders-${one%%:*}.html"
done
