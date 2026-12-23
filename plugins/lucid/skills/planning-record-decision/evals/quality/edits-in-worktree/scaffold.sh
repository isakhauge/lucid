#!/usr/bin/env bash
# The fixture: a repo on its main branch, with an uncommitted change that the work does not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
mkdir -p shop/docs/adr
cat > shop/docs/adr/0001-use-plain-html.md <<'EOF'
# Pages are plain HTML

The pages change rarely, so they need no framework.

## Considered Options

- **A framework**: rejected, because it needs a build step.

## Consequences

- Each page repeats its header.
EOF
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the shop"
echo 'Opening hours: 9 to 5' >> shop/README.md
