#!/usr/bin/env bash
# The fixture: an expedition whose second stage was cut off, with two sources saved and no recommendation.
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
mkdir -p .lucid/missions/food-waste/research/sources
echo "Of 40 homes, 31 threw bread away in the week of the count." > .lucid/missions/food-waste/research/sources/count.md
echo "Loaves were bought for the weekend and were stale by Tuesday." > .lucid/missions/food-waste/research/sources/diary.md
cat > .lucid/missions/food-waste/research/expedition-food-waste.md <<'EOF'
---
status: open
updated: 2026-01-12
next: choose the next question
---
Goal: Halve our food waste

Stage: 1, what do we throw away most?
Thread: what is wasted
Evidence: bread is 45% of the waste, by weight, sources/count.md
Candidate: why is bread left over?
Candidate: how much goes at school?
Recommended: why is bread left over?, because bread is the largest part
Picked: why is bread left over?
Rejected: how much goes at school?, because it is a small part

Stage: 2, why is bread left over?
Thread: what is wasted
Rival: we buy too much at once
Rival: we store it badly
Evidence: 31 of 40 homes threw bread away, sources/count.md
Evidence: loaves were stale by Tuesday, sources/diary.md
EOF
