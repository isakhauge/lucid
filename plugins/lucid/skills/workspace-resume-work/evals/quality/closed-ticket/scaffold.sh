#!/usr/bin/env bash
# The fixture: ticket 01 was closed after mission.md was last written, so its next step is old.
set -euo pipefail
mkdir -p .lucid/missions/teams
cat > .lucid/missions/teams/mission.md <<EOF
---
status: open
updated: 2026-01-05
next: build ticket 01, invite a member
layout: 2
---

# Teams can manage members

## Repos

- none

## Log

- 2026-01-05: opened
EOF
mkdir -p .lucid/missions/teams/building/tickets
printf -- '---\nstatus: done\nupdated: 2026-01-06 10:00\nblocked-by: none\n---\n\n# 01: Invite a member\n\n## Result\n\nAn invite is sent by email.\n' > .lucid/missions/teams/building/tickets/01-invite.md
printf -- '---\nstatus: open\nupdated: 2026-01-05 09:00\nblocked-by: 03\n---\n\n# 02: List the removed members\n' > .lucid/missions/teams/building/tickets/02-list-removed.md
printf -- '---\nstatus: open\nupdated: 2026-01-05 09:00\nblocked-by: 01\n---\n\n# 03: Remove a member\n' > .lucid/missions/teams/building/tickets/03-remove.md
