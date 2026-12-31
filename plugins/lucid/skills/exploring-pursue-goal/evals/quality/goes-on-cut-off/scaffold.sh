#!/usr/bin/env bash
# The fixture: an exploration that was killed in round 1, with one of its two questions answered.
set -euo pipefail
mkdir -p library
cat > library/index.md <<'EOF'
# Sources on small servers

- fan-test.md: lab report 14, on the case fan
- disk-test.md: lab report 15, on the hard disk
- supply-test.md: lab report 16, on the power supply
- heat-test.md: lab report 17, on heat with and without a fan
EOF
cat > library/fan-test.md <<'EOF'
# Lab report 14, 3 May 2026: the case fan

At one metre and idle, the whole server measured 31.5 dB(A). With the case fan unplugged for two minutes, it measured 22.1 dB(A). With a 140 mm fan at 500 rpm in its place, it measured 23.4 dB(A).
EOF
cat > library/disk-test.md <<'EOF'
# Lab report 15, 4 May 2026: the hard disk

At one metre and idle, the same server measured 30.9 dB(A) with the hard disk stopped and the case fan running.
EOF
cat > library/supply-test.md <<'EOF'
# Lab report 16, 5 May 2026: the power supply

At one metre and idle, the power supply of the same server measured 17.4 dB(A) alone.
EOF
cat > library/heat-test.md <<'EOF'
# Lab report 17, 6 May 2026: heat after two hours at full load

| Case | Processor | Hard disk |
|---|---|---|
| as sold, small fan | 64 °C | 38 °C |
| no fan | 92 °C | 57 °C |
| 140 mm fan at 500 rpm | 71 °C | 44 °C |
EOF
at=.lucid/missions/quiet-server
mkdir -p "$at/research"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: explore from the finish line
layout: 2
---

# A small server at home that nobody hears

## Finish line

- [ ] At one metre and idle, the whole server measures under 25 dB(A)
- [ ] After two hours at full load, the processor stays under 80 °C
- [ ] Never: the hard disk gets warmer than 50 °C
- Out: the price of electricity

## Repos

- none

## Log

- 2026-05-10: agreed the finish line
EOF
cat > "$at/research/exploration-quiet-server.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: answer the questions of round 1
---

Goal: a small server at home that nobody hears
Given: All sources lie in the folder library of this working folder, listed in library/index.md, and nowhere else.

Round: 1
Question: Which part makes most of the noise?
- Blocks: check 1. The case fan: replace or remove it. The hard disk: replace the disk.
Question: How warm does it get without the small fan?
- Blocks: checks 2 and 3. Under the limits: no fan is needed. Above them: another way to cool it.
Evidence: 31.5 dB(A) as sold and 22.1 dB(A) with the case fan unplugged, library/fan-test.md
Answered: Which part makes most of the noise?, the case fan
EOF
