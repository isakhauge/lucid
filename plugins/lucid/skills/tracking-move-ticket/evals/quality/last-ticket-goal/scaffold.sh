#!/usr/bin/env bash
# The fixture: a Mission with tickets.
set -euo pipefail
at=.lucid/missions/teams
mkdir -p "$at/tickets"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: take the next ready ticket, or check the goal when none is open
---

# Owners can invite a member and remove a member

## Repos

- none

## Log

- 2026-01-10: opened
EOF
cat > "$at/tickets/01-invite.md" <<'EOF'
---
status: open
updated: 2026-01-12 09:00
next: write the mail
blocked-by: none
---
# 01: Invite a member

A member gets a mail with a link.
EOF
