#!/usr/bin/env bash
# The fixture: a repo with one open Mission, which has another goal.
set -euo pipefail
git init -q -b main .
git config user.name "Fixture User"
git config user.email "fixture@example.com"
echo '# Bistro' > README.md
git add README.md
git commit -q -m "Start"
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

- $PWD, branch \`main\`

## Log

- 2026-01-10: opened
EOF
