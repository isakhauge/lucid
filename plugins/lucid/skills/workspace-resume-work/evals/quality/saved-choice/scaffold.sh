#!/usr/bin/env bash
# The fixture: a finished stage with three candidates, and one is recommended.
set -euo pipefail
mkdir -p .lucid/missions/food-waste/research
cat > .lucid/missions/food-waste/mission.md <<'EOF'
---
status: open
updated: 2026-01-10
next: choose the next question
layout: 2
---

# Halve our food waste

## Repos

- none

## Log

- 2026-01-10: opened
EOF
cat > .lucid/missions/food-waste/research/expedition-food-waste.md <<'EOF'
---
status: open
updated: 2026-01-12
next: choose the next question
waits-for: you
---
Goal: Halve our food waste

Stage: 1, what do we throw away most?
Thread: what is wasted
Evidence: bread is 45% of the waste, by weight, research-count.md
Candidate: why is bread left over?
Candidate: how much goes at school?
Candidate: does a shared freezer help?
Recommended: why is bread left over?, because bread is the largest part
EOF
