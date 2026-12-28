#!/usr/bin/env bash
# The fixture: an open Mission with an open expedition and an open ticket.
set -euo pipefail
at=.lucid/missions/food-waste
mkdir -p "$at/tickets"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: take the next ready ticket, or check the goal when none is open
---

# We throw away half as much food

## Repos

- none

## Log

- 2026-01-10: opened
- 2026-01-12: stage 1 is in expedition-food-waste.md, and ticket 01 is filed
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
cat > "$at/tickets/01-list.md" <<'EOF'
---
status: open
updated: 2026-01-12 09:00
next: write the list
blocked-by: none
---
# 01: A shopping list for one week

One list on the fridge. Done when it holds the food of one week.
EOF
