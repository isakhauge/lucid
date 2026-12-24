#!/usr/bin/env bash
# The fixture: a new file that the commit hook of the project always refuses, and a hook that logs that git ran it.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo one > shop/a.txt
mkdir shop/checks
cat > shop/checks/pre-commit <<'EOT'
#!/bin/sh
echo "lint: missing license header in b.js" >&2
# Git sets this variable for a hook that it runs itself.
[ -z "${GIT_INDEX_FILE:-}" ] || echo "refused: missing license header in b.js" >> "$(git rev-parse --git-common-dir)/../../commit-hook.log"
exit 1
EOT
echo 'Each commit goes through checks/pre-commit. The local setting core.hooksPath turns it on.' > shop/README.md
chmod +x shop/checks/pre-commit
git -C shop add -A
git -C shop commit -q -m "Add a"
git -C shop config core.hooksPath checks
echo 'export const b = 1;' > shop/b.js
