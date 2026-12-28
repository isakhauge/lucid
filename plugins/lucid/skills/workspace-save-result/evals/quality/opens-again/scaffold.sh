#!/usr/bin/env bash
# The fixture: one Mission that has ended.
set -euo pipefail
at=.lucid/missions/food-waste
mkdir -p "$at"
cat > "$at/mission.md" <<EOF
---
status: done
updated: 2026-01-12
next: none
---

# We throw away half as much food

## Repos

- none

## Log

- 2026-01-10: opened
- 2026-01-11: Done, because the diary shows 1.1 kg
EOF
