#!/usr/bin/env bash
# The fixture: one Mission, and it is done.
set -euo pipefail
mkdir -p .lucid/missions/new-menu
cat > .lucid/missions/new-menu/mission.md <<EOF
---
status: done
updated: 2026-01-10
next: none
---

# The cafe has a new menu

## Repos

- none

## Log

- 2026-01-10: the menu is printed
EOF
