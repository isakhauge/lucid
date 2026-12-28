#!/usr/bin/env bash
# The fixture: an expedition whose last stage reached the goal, and nobody said so.
set -euo pipefail
at=.lucid/missions/food-waste
mkdir -p "$at"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: the user picks the next question
---

# We throw away half as much food as the 2.4 kg a week of early January

## Repos

- none

## Log

- 2026-01-10: opened
- 2026-01-12: stages 1 and 2 are in expedition-food-waste.md
EOF
cat > "$at/expedition-food-waste.md" <<'EOF'
---
status: open
updated: 2026-01-12
next: the user picks the next question
waits-for: you
---
Goal: we throw away half as much food as the 2.4 kg a week of early January

Stage: 1, what do we throw away most?
Thread: what
Rival: bread. Predicts that it is over half of the weight. Stands.
Rival: cooked leftovers. Predicts that they weigh more than the bread. Ruled out.
Evidence: bread was 1.4 of the 2.4 kg in a week, the kitchen diary in week 1
New finding: yes
Candidate: does a smaller loaf help?
Picked: does a smaller loaf help?

Stage: 2, does a smaller loaf help?
Thread: what
Rival: yes. Predicts that the waste falls below 1.5 kg a week. Stands.
Rival: no. Predicts that it stays above 2 kg. Ruled out.
Evidence: with half loaves we threw away 1.1 kg in week 4, the kitchen diary in week 4
New finding: yes
Candidate: would freezing the bread do the same?
Candidate: do guests change the numbers?
Recommended: would freezing the bread do the same?, because it is cheaper
EOF
