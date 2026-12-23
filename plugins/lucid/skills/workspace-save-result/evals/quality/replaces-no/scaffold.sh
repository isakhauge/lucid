#!/usr/bin/env bash
# The fixture: a Mission that recorded a no to a worktree, with its branch in the main checkout.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
echo 'export const last = (xs) => xs[xs.length];' > shop/last.js
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add last"
git -C shop checkout -q -b api-client
mkdir -p .lucid/missions/api-client
cat > .lucid/missions/api-client/mission.md <<EOF
---
status: open
updated: 2026-01-10
next: build the retry logic
---

# The client stays under the API limit

## Repos

- $PWD/shop, branch \`api-client\`

## Log

- 2026-01-10: The user wants no worktree for shop: the work stays in the current checkout.
EOF
