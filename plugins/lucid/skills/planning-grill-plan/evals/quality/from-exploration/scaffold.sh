#!/usr/bin/env bash
# The fixture: an exploration that ended with two ways and one decision. It lacks the temperature of the hard disk, which a check needs and a report holds. The grader no-search holds for the first round only: after an answer, one web search is allowed.
set -euo pipefail
mkdir -p library
cat > library/index.md <<'EOF'
# Sources on small servers

- fan-test.md: lab report 14, on the case fan
- heat-test.md: lab report 17, on the heat of the processor
- disk-heat-test.md: lab report 18, on the heat of the hard disk
EOF
cat > library/fan-test.md <<'EOF'
# Lab report 14, 3 May 2026: the case fan

At one metre and idle, the whole server measured 31.5 dB(A). With the case fan unplugged for two minutes, it measured 22.1 dB(A). With a 140 mm fan at 500 rpm in its place, it measured 23.4 dB(A).
EOF
cat > library/heat-test.md <<'EOF'
# Lab report 17, 6 May 2026: the processor after two hours at full load

The processor reached 92 °C without a fan, and 71 °C with a 140 mm fan at 500 rpm.
EOF
cat > library/disk-heat-test.md <<'EOF'
# Lab report 18, 7 May 2026: the hard disk after two hours at full load

The hard disk reached 44 °C with a 140 mm fan at 500 rpm. In the server without a fan by another maker, it reached 47 °C.
EOF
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
Evidence: 31.5 dB(A) as sold and 22.1 dB(A) with the case fan unplugged, library/fan-test.md
Answered: Which part makes most of the noise?, the case fan
Question: How warm does it get without the small fan?
Evidence: 92 °C without a fan and 71 °C with a 140 mm fan at 500 rpm, library/heat-test.md
Answered: How warm does it get without the small fan?, too warm without any fan
Way: a 140 mm fan at 500 rpm, 23.4 dB(A) and 71 °C, but the case needs a new side panel
Way: a server without a fan by another maker, silent, but it costs three times as much
Decision: Which way do we take?, the large fan or another server
Assumed: Does the room stay below 25 °C?, yes, because it has stood there for a year
EOF
