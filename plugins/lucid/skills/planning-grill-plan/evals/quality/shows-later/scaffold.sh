#!/usr/bin/env bash
# The fixture: a plan whose decisions are all made.
set -euo pipefail
at=.lucid/missions/quiet-server
mkdir -p "$at/research" "$at/planning"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: plan from exploration-quiet-server.md
layout: 2
---

# A small server at home that nobody hears

## Finish line

- [ ] At one metre and idle, the whole server measures under 25 dB(A)
- [ ] After two hours at full load, the processor stays under 80 °C
- [ ] Never: the hard disk gets warmer than 50 °C
- Out: the price of electricity

## Later

- A case in the color of the shelf. If it waits: the server stands out in the room

## Repos

- none

## Log

- 2026-05-10: explored it (exploration-quiet-server.md)
EOF
cat > "$at/research/exploration-quiet-server.md" <<'EOF'
---
status: done
updated: 2026-05-10
next: plan from exploration-quiet-server.md
---

Goal: a small server at home that nobody hears

Round: 1
Question: Which part makes most of the noise?
Evidence: 31.5 dB(A) as sold and 22.1 dB(A) with the case fan unplugged, lab report 14
Answered: Which part makes most of the noise?, the case fan
Question: How warm does it get without the small fan?
Evidence: 92 °C without a fan and 71 °C with a 140 mm fan at 500 rpm, lab report 17
Answered: How warm does it get without the small fan?, too warm without any fan
Way: a 140 mm fan at 500 rpm, 23.4 dB(A) and 71 °C, but the case needs a new side panel
Way: a server without a fan by another maker, silent, but it costs three times as much
Decision: Which way do we take?, the large fan or another server
Assumed: Does the room stay below 25 °C?, yes, because it has stood there for a year
EOF
cat > "$at/planning/plan.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: confirm the summary
---

- 2026-05-10: Decided: a 140 mm fan at 500 rpm. Why: it is quiet and cool enough. Rejected: a server without a fan, because it costs three times as much.
- 2026-05-10: Assumed: the room stays below 25 °C. Why: it did for a year.
EOF
