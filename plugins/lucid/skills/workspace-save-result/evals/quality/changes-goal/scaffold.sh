#!/usr/bin/env bash
# The fixture: one open Mission.
set -euo pipefail
at=.lucid/missions/food-waste
mkdir -p "$at"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: keep a diary for one week
---

# We throw away half as much food

## Repos

- none

## Log

- 2026-01-10: opened
EOF
