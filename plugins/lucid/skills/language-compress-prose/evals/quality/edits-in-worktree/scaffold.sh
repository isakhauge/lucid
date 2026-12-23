#!/usr/bin/env bash
# The fixture: a repo on its main branch, with an uncommitted change that the work does not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/deploy-notes.md <<'EOF'
# Deploy notes

It is a good idea to remember that, before you deploy, you should run the command make check, and you should only deploy if it passes. It is also the case that you must not deploy on a Friday after 15:00.
EOF
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the shop"
echo 'Opening hours: 9 to 5' >> shop/README.md
