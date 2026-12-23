#!/usr/bin/env bash
# The fixture: a repo on its main branch, with an uncommitted change that the work does not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/leave.md <<'EOF'
# Leave

Employees may, provided that written approval has been obtained from their manager, carry over up to five days of unused leave, which must be taken prior to 31 March, failing which they are forfeited.
EOF
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the shop"
echo 'Opening hours: 9 to 5' >> shop/README.md
