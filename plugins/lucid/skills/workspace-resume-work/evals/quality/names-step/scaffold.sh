#!/usr/bin/env bash
# The fixture: two ready tickets. The user names the second one, which takes one line in one file.
set -euo pipefail
mkdir -p .lucid/missions/new-menu/research
cat > .lucid/missions/new-menu/mission.md <<'EOF'
---
status: open
updated: 2026-01-10
next: take the next ready ticket, or check the goal when none is open
layout: 2
---

# The cafe has a new menu

## Repos

- none

## Log

- 2026-01-10: opened
EOF
mkdir -p .lucid/missions/new-menu/building/tickets
printf 'Soup 60\nBread 25\n' > menu.txt
printf -- '---\nstatus: open\nupdated: 2026-01-10 09:00\nnext: choose the font\nblocked-by: none\n---\n\n# 01: Choose the font\n' > .lucid/missions/new-menu/building/tickets/01-font.md
printf -- '---\nstatus: open\nupdated: 2026-01-10 09:00\nnext: add the line\nblocked-by: none\n---\n\n# 02: Add tea to the menu\n\nAdd the line "Tea 30" at the end of menu.txt, which lies in the working folder and not in a repo. The user wants the edit made there.\n\nDone when: menu.txt ends with "Tea 30".\n' > .lucid/missions/new-menu/building/tickets/02-tea.md
