#!/usr/bin/env bash
# The fixture: three open Missions and one that is done. The one of the repo shop is not the newest in its mission.md.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
git -C shop commit -q --allow-empty -m "Start"
mkdir -p .lucid/missions/teams
cat > .lucid/missions/teams/mission.md <<EOF
---
status: open
updated: 2026-01-05
next: build ticket 01
---

# Teams can invite members

## Repos

- $PWD/shop, branch \`main\`

## Log

- 2026-01-05: opened
EOF
mkdir -p .lucid/missions/teams/tickets
printf -- '---\nstatus: done\nupdated: 2026-01-06 10:00\nblocked-by: none\n---\n\n# 01: Invite a member\n' > .lucid/missions/teams/tickets/01-invite.md
printf -- '---\nstatus: open\nupdated: 2026-01-05 09:00\nblocked-by: 01\n---\n\n# 02: Remove a member\n' > .lucid/missions/teams/tickets/02-remove.md
mkdir -p .lucid/missions/new-menu
cat > .lucid/missions/new-menu/mission.md <<EOF
---
status: open
updated: 2026-01-12
next: choose the font
---

# The cafe has a new menu

## Repos

- none

## Log

- 2026-01-12: opened
EOF
mkdir -p .lucid/missions/api-client
cat > .lucid/missions/api-client/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: write the retry logic
---

# The client stays under the API limit

## Repos

- /work/api, branch \`main\`

## Log

- 2026-01-10: opened
EOF
mkdir -p .lucid/missions/old-logo
cat > .lucid/missions/old-logo/mission.md <<EOF
---
status: done
updated: 2026-01-13
next: none
---

# The shop has a new logo

## Repos

- none

## Log

- 2026-01-13: opened
EOF
