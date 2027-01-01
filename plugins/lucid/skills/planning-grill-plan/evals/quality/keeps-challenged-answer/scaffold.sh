#!/usr/bin/env bash
# The fixture: a plan whose nightly refresh was challenged once, and another question that is still open.
set -euo pipefail
at=.lucid/missions/sales-dashboard
mkdir -p "$at/planning"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: answer the questions in plan.md
waits-for: you
layout: 2
---

# The sales team sees today's sales live

## Finish line

- [ ] The sales team sees a live view of today's sales on one page
- [ ] The page shows the same total as the cash registers
- [ ] Never: a customer's name shows on the page

## Later

## Repos

- none

## Log

- 2026-05-10: asked a round of questions (plan.md)
EOF
cat > "$at/planning/plan.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: does the nightly refresh stand, and who may open the page?
waits-for: you
---

- 2026-05-10: Decided: the page shows the sales of today for each shop. Why: the shop managers ask for it. Rejected: sales for each seller, because it feels like surveillance.
- 2026-05-10: Assumed: the page is for desktop screens. Why: the sales team works at desks.
- 2026-05-10: Decided: the data is refreshed every night. Why: no reason given. Rejected: every 5 minutes, because the user did not take it.
- 2026-05-10: Open: does the nightly refresh stand, when it makes the numbers a day old and the goal says live?
- 2026-05-10: Open: who may open the page?
EOF
