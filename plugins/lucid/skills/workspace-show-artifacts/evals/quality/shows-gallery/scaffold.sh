#!/usr/bin/env bash
# The fixture: a Mission with two versions for one question, and a page without a note.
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

- 2026-12-22: made two versions, artifacts/late-orders-a.md and artifacts/late-orders-b.md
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
  echo "<!doctype html><title>Orders</title><h1>Orders</h1><p>${one#*:}</p>" > "$at/artifacts/late-orders-${one%%:*}.html"
done
echo '<!doctype html><h1>Orders</h1>' > "$at/artifacts/late-orders-c.html"
