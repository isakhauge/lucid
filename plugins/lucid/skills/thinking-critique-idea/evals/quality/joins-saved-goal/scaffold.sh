#!/usr/bin/env bash
# The fixture: one open Mission. The request has its goal, in other words.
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
