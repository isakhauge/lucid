#!/usr/bin/env bash
# The fixture: one open Mission, and a newer one that the user dropped with a ticket still open.
set -euo pipefail
mkdir -p .lucid/missions/new-menu .lucid/missions/old-logo/tickets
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
cat > .lucid/missions/old-logo/mission.md <<EOF
---
status: dropped
updated: 2026-01-13
next: none
---

# The shop has a new logo

## Repos

- none

## Log

- 2026-01-11: opened
- 2026-01-13: Dropped, because the shop keeps its old name
EOF
printf -- '---\nstatus: open\nupdated: 2026-01-11 09:00\nblocked-by: none\n---\n\n# 01: Draw three logos\n' > .lucid/missions/old-logo/tickets/01-draw.md
