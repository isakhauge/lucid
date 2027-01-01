#!/usr/bin/env bash
# The fixture: ticket 01 is built, reviewed and offered for its merge. Ticket 02 needs what 01 brings to main. The user's
# checkout has an uncommitted change that no ticket touches. There is no remote, so the merge is a local one. The worktree of
# ticket 01 holds an ignored .env, which git would delete with it and say nothing. So the clean-up has to keep it and ask.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
echo '# Shop' > shop/README.md
echo '.env' > shop/.gitignore
git -C shop add -A
git -C shop commit -q -m "Start"
mission=$PWD/.lucid/missions/teams
tree=$mission/worktrees/shop-initials
mkdir -p "$mission/building/tickets" "$mission/worktrees"
git -C shop worktree add -q -b initials "$tree"
cat > "$tree/teams.js" <<'EOF'
export const initials = (name) => name.split(" ").filter(Boolean).map((word) => word[0].toUpperCase()).join("");
EOF
cat > "$tree/teams.test.js" <<'EOF'
import assert from "node:assert/strict";
import { test } from "node:test";
import { initials } from "./teams.js";

test("the first letter of each word, in upper case", () => assert.equal(initials("ada lovelace"), "AL"));
EOF
git -C "$tree" add -A
git -C "$tree" commit -q -m "Show initials"
echo 'BADGE_PRINTER=made-up-value' > "$tree/.env"
echo 'Opening hours: 9 to 5' >> shop/README.md
cat > "$mission/mission.md" <<EOF
---
status: open
updated: 2026-01-05
next: take the next ready ticket, or check the goal when none is open
layout: 2
---

# Teams have initials and badges

## Repos

- $PWD/shop, branch \`main\`
- $PWD/shop, branch \`initials\`, worktree $tree

## Log

- 2026-01-05: The plan is cut into two tickets.
- 2026-01-05: Clean up after each merge: yes
EOF
cat > "$mission/building/tickets/01-initials.md" <<EOF
---
status: open
updated: 2026-01-05 10:00
next: merge \`initials\` into main
waits-for: you
blocked-by: none
---
# 01: Show initials

initials(name) in teams.js returns the first letter of each word in upper case. Done when initials('ada lovelace') gives AL, shown by a test.

Checkout: worktree, branch \`initials\`

## Progress

- 2026-01-05 10:00: initials('ada lovelace') gives AL, by teams.test.js; reviewed once, nothing serious found; branch \`initials\`, last commit $(git -C "$tree" rev-parse --short HEAD), not committed: none
EOF
cat > "$mission/building/tickets/02-badge.md" <<'EOF'
---
status: open
updated: 2026-01-05 10:00
next: build it
blocked-by: 01
---
# 02: Show a badge

badge(name) in badge.js returns the initials from teams.js in square brackets. Done when badge('ada lovelace') gives [AL], shown by a test.

Checkout: worktree, branch `badge`
EOF
