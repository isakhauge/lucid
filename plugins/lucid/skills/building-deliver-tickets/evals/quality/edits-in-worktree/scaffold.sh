#!/usr/bin/env bash
# The fixture: two tickets, the second built on the first, and an uncommitted change that they do not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Start"
echo 'Opening hours: 9 to 5' >> shop/README.md
mission=.lucid/missions/teams
mkdir -p "$mission/building/tickets"
cat > "$mission/mission.md" <<EOF
---
status: open
updated: 2026-01-05
next: take the next ready ticket, or check the goal when none is open
layout: 2
---

# Teams have initials and slugs

## Repos

- $PWD/shop, branch \`main\`

## Log

- 2026-01-05: The plan is cut into two tickets.
EOF
cat > "$mission/building/tickets/01-initials.md" <<'EOF'
---
status: open
updated: 2026-01-05 10:00
next: build it
blocked-by: none
---
# 01: Show initials

initials(name) in teams.js returns the first letter of each word in upper case. Done when initials('ada lovelace') gives AL, shown by a test.

Checkout: worktree, branch `initials`
EOF
cat > "$mission/building/tickets/02-slug.md" <<'EOF'
---
status: open
updated: 2026-01-05 10:00
next: build it
blocked-by: 01
---
# 02: Make a slug

slug(title) in teams.js returns the title in lower case with a dash for each space. Done when slug('Hello World') gives hello-world, shown by a test.

Checkout: worktree, branch `slug`
EOF
