#!/usr/bin/env bash
# The fixture: a short plan with one open question, the last one.
set -euo pipefail
at=.lucid/missions/customer-records
mkdir -p "$at/planning"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: answer the questions in plan.md
waits-for: you
layout: 2
---

# The shop keeps no customer record longer than it may

## Finish line

- [ ] No record of a customer without an order in the last five years is left
- [ ] The search for a customer takes less than one second
- [ ] Never: the record of a customer with an order in the last five years is lost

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
next: how are the old records deleted?
waits-for: you
---

- 2026-05-10: Decided: a record is old when the customer has had no order for five years. Why: the bookkeeping rules ask for five years. Rejected: three years, because it is too short for them.
- 2026-05-10: Decided: one person in the office runs the clean-up once, on a Sunday. Why: the shop is closed then. Rejected: an automatic clean-up, because it is needed only once.
- 2026-05-10: Assumed: the records are in one database. Why: the plan names one.
- 2026-05-10: Open: how are the old records deleted?
EOF
