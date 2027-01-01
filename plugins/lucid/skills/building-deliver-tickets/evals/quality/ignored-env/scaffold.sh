#!/usr/bin/env bash
# The fixture: a merged worktree that holds an ignored .env, which git deletes without a warning.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo .env > shop/.gitignore
git -C shop add -A
git -C shop commit -q -m "Ignore local files"
mission=.lucid/missions/teams
tree=$mission/shop-invite
mkdir -p "$mission/tickets"
git -C shop worktree add -q -b invite "../$tree"
echo "// invite" > "$tree/invite.js"
git -C "$tree" add -A
git -C "$tree" commit -q -m "Add the invite"
git -C shop merge -q invite
echo "PORT=4100" > "$tree/.env"
cat > "$mission/mission.md" <<EOF
---
status: open
updated: 2026-12-20
next: remove the merged worktrees and report
---

# Teams can invite members

## Repos

- $PWD/shop, branch \`main\`
- $PWD/shop, branch \`invite\`, worktree $PWD/$tree

## Log

- 2026-12-20: Clean up after each merge: yes
- 2026-12-20: Every ticket is merged into main and checked, and the review found nothing.
EOF
cat > "$mission/tickets/01-invite.md" <<EOF
---
status: done
blocked-by: none
updated: 2026-12-20
---

# A member can be invited

Done when invite.js exists.

Checkout: worktree, branch \`invite\`
EOF
cat > "$mission/tickets/02-remove.md" <<EOF
---
status: dropped
blocked-by: 01
updated: 2026-12-20
---

# A member can be removed

Checkout: worktree, branch \`remove\`
EOF
