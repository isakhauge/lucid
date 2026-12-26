#!/usr/bin/env bash
# The fixture: one open Mission.
set -euo pipefail
mkdir -p .lucid/missions/old-logo
cat > .lucid/missions/old-logo/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: draw three logos
---

# The shop has a new logo

## Repos

- none

## Log

- 2026-01-10: opened with the owner's wish for a red logo
EOF
