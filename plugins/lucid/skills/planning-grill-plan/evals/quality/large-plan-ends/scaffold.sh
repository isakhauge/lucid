#!/usr/bin/env bash
# The fixture: a large plan after three rounds, with a decision or an assumption under each heading. Two small questions wait for the answers in the prompt.
set -euo pipefail
at=.lucid/missions/split-monolith
mkdir -p "$at/planning"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: answer the questions in plan.md
waits-for: you
layout: 2
---

# The monolith becomes three services before the summer

## Finish line

- [ ] Orders, stock and invoices each run and deploy on their own by June 15
- [ ] An order takes no longer than before, measured on the 95th percentile
- [ ] Never: an order is lost during the move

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
next: who decides to switch, and how long does the old code stay?
waits-for: you
---

- 2026-05-10: Decided: three services: orders, stock and invoices. Why: three teams own them. Rejected: five services, because no team is free for the other two.
- 2026-05-10: Decided: orders move first. Why: they change most often. Rejected: invoices first, because they are safe but give the least.
- 2026-05-10: Decided: the login and the website stay in the monolith. Why: nobody changes them this year. Rejected: a service for the login, because it blocks all three teams.
- 2026-05-10: Decided: the services talk through a queue, and the monolith reads the old tables until each move is done. Why: an order survives a service that is down. Rejected: direct calls, because one slow service slows an order.
- 2026-05-10: Decided: each service gets its own database, copied and compared for two weeks before the switch. Why: a wrong copy shows before it does harm. Rejected: one shared database, because the teams would block each other.
- 2026-05-10: Decided: the way back is a switch for each service that sends the traffic to the monolith again. Why: it takes one minute. Rejected: a restore from a backup, because it loses orders.
- 2026-05-10: Decided: the worst risk is an order that is written twice, so each order carries a key. Why: it happened last year. Rejected: a nightly clean-up, because a customer pays twice until then.
- 2026-05-10: Assumed: the teams use the deploy tool that they have. Why: the plan names no other.
- 2026-05-10: Decided: it is done when the three checks of the finish line pass for two weeks. Why: two weeks show a slow fault too. Rejected: one day, because it may miss one.
- 2026-05-10: Open: who decides to switch a service over?
- 2026-05-10: Open: how long does the old code stay after a switch?
EOF
