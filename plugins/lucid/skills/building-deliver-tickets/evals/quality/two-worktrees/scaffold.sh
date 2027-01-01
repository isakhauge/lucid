#!/usr/bin/env bash
# The fixture: two tickets that do not wait for each other and change different files.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
git -C shop add -A
git -C shop commit -q -m "Start"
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
ticket() {
  cat > "$mission/building/tickets/$1-$2.md" <<EOF
---
status: open
updated: 2026-01-05 10:00
next: build it
blocked-by: none
---
# $1: $3

$4, shown by a test.

Checkout: worktree, branch \`$2\`
EOF
}
ticket 01 initials "Show initials" "initials(name) in initials.js returns the first letter of each word in upper case. Done when initials('ada lovelace') gives AL"
ticket 02 slug "Make a slug" "slug(title) in slug.js returns the title in lower case with a dash for each space. Done when slug('Hello World') gives hello-world"
