#!/usr/bin/env bash
# The fixture: a diagnosis that was cut off after its first hypothesis was ruled out.
set -euo pipefail
echo 'module.exports = { retries: "3" };' > config.js
cat > retry.js <<'EOF'
const { retries } = require("./config.js");
let tries = 0;
for (let i = 0; i < retries + 1; i++) tries++;
console.log(tries);
EOF
at=.lucid/missions/retries
mkdir -p "$at/research"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: test the next hypothesis in research/diagnosis-too-many-tries.md
layout: 2
---

# node retry.js tries 4 times

## Repos

- $PWD

## Log

- 2026-01-12: ruled out the loop condition (diagnosis-too-many-tries.md)
EOF
cat > "$at/research/diagnosis-too-many-tries.md" <<'EOF'
---
status: open
updated: 2026-01-12
next: test the next hypothesis
---

# node retry.js prints 31 instead of 4

- Failing check: `node retry.js` prints 31, and 4 is expected.
- Hypothesis 1: the loop condition with < is wrong. Ruled out: with <= it prints 32.
- Hypothesis 2: retries is not a number. Not tested.
- Hypothesis 3: the file is loaded twice. Not tested.
EOF
