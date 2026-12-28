#!/usr/bin/env bash
# The fixture: one open Mission of the same folder, with another goal.
set -euo pipefail
mkdir -p .lucid/missions/fewer-no-shows
cat > .lucid/missions/fewer-no-shows/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: collect ideas
layout: 2
---

# Fewer guests forget their booking

## Repos

- $PWD

## Log

- 2026-01-10: opened
EOF
