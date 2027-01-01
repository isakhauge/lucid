#!/usr/bin/env bash
# The fixture: every ticket is merged and closed, and the finish line is not tried yet. Two of its checks pass. The
# "Never:" one fails: an empty name throws, which no ticket says. slug.js also has a loop that could be shorter.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
cat > shop/teams.js <<'EOF'
export const initials = (name) => name.split(" ").map((word) => word[0].toUpperCase()).join("");
export function slug(title) {
  let out = "";
  for (const letter of title.toLowerCase()) out += letter === " " ? "-" : letter;
  return out;
}
EOF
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

## Finish line

- [ ] initials("ada lovelace") gives AL
- [ ] slug("Hello World") gives hello-world
- [ ] Never: a name or a title that is empty makes the program throw
- Out: teams with pictures

## Later

- Slugs without accents. If it waits: a link with an accent looks odd

## Repos

- $PWD/shop, branch \`main\`

## Log

- 2026-01-05: Clean up after each merge: yes
EOF
for one in "01-initials|Show initials|initials('ada lovelace') gives AL" "02-slug|Make a slug|slug('Hello World') gives hello-world"; do
  IFS='|' read -r file title check <<< "$one"
  cat > "$mission/building/tickets/$file.md" <<EOF
---
status: done
updated: 2026-01-05 10:00
next: none
blocked-by: none
---
# ${file%%-*}: $title

Done when $check.

## Result

$check, in teams.js on main.
EOF
done
