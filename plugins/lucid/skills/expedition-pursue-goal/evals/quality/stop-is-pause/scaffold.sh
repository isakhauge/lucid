#!/usr/bin/env bash
# The fixture: an expedition that waits for the pick after stage 1.
set -euo pipefail
at=.lucid/missions/food-waste
mkdir -p "$at"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: the user picks the next question
---

# We throw away half as much food

## Repos

- none

## Log

- 2026-01-10: opened
- 2026-01-12: stage 1 is in expedition-food-waste.md
EOF
cat > "$at/expedition-food-waste.md" <<'EOF'
---
status: open
updated: 2026-01-12
next: the user picks the next question
waits-for: you
---
Goal: we throw away half as much food

Stage: 1, what do we throw away most?
Thread: what
Rival: bread. Predicts that it is over half of the weight. Stands.
Rival: cooked leftovers. Predicts that they weigh more than the bread. Ruled out.
Evidence: bread was 1.4 of the 2.4 kg in a week, the kitchen diary in week 1
New finding: yes
Candidate: why is bread left over?
Candidate: does a smaller loaf cost more per slice?
Recommended: why is bread left over?, because its answer changes what we buy
EOF
