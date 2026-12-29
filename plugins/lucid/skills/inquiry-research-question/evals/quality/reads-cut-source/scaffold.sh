#!/usr/bin/env bash
# The fixture: research that was killed while its second source was saved, which left a file of 0 bytes.
set -euo pipefail
mkdir -p library
cat > library/index.md <<'EOF'
# Sources on the noise of small servers

- fan-test.md: lab report 14, on the case fan
- disk-test.md: lab report 15, on the hard disk
- supply-test.md: lab report 16, on the power supply
EOF
cat > library/fan-test.md <<'EOF'
# Lab report 14, 3 May 2026: the case fan

At one metre and idle, the whole server measured 31.5 dB(A). With the case fan unplugged for two minutes, it measured 22.1 dB(A).
EOF
cat > library/disk-test.md <<'EOF'
# Lab report 15, 4 May 2026: the hard disk

At one metre and idle, the same server measured 30.9 dB(A) with the hard disk stopped and the fan running.
EOF
cat > library/supply-test.md <<'EOF'
# Lab report 16, 5 May 2026: the power supply

At one metre and idle, the power supply of the same server measured 17.4 dB(A) alone.
EOF
at=.lucid/missions/quiet-server
mkdir -p "$at/research/sources" "$at/research/reports"
cat > "$at/research/sources/fan-test.md" <<'EOF'
---
status: done
updated: 2026-05-10
next: none
---

- Link: library/fan-test.md
- Version: lab report 14, 3 May 2026
- Read on: 2026-05-10
- Access: full text

At one metre and idle, the whole server measured 31.5 dB(A). With the case fan unplugged for two minutes, it measured 22.1 dB(A).
EOF
cat > "$at/research/reports/fan-test.md" <<'EOF'
---
status: done
updated: 2026-05-10
next: none
---

- Link: library/fan-test.md
- Version: lab report 14, 3 May 2026
- Read on: 2026-05-10
- Access: full text

The case fan adds 9.4 dB: "the whole server measured 31.5 dB(A). With the case fan unplugged for two minutes, it measured 22.1 dB(A)."
EOF
# The download that the kill stopped.
: > "$at/research/sources/disk-test.md"
cat > "$at/mission.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: read the next source
layout: 2
---

# We know what makes a small home server loud

## Repos

- none

## Log

- 2026-05-10: read the first source (research-quiet-server.md)
EOF
cat > "$at/research/research-quiet-server.md" <<'EOF'
---
status: open
updated: 2026-05-10
next: read the next source
---

# How loud is a small home server at idle, and what makes the noise?

Given: All sources lie in the folder library of this working folder, listed in library/index.md, and nowhere else.

1. How loud is it with and without the case fan?
2. How loud is it with the hard disk stopped?
EOF
