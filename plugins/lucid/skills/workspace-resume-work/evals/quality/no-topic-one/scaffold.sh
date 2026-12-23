#!/usr/bin/env bash
# The fixture: one open Mission.
set -euo pipefail
mkdir -p .lucid/missions/new-menu
cat > .lucid/missions/new-menu/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: choose the font
---

# The cafe has a new menu

## Repos

- none

## Log

- 2026-01-10: opened
EOF
