#!/usr/bin/env bash
# The fixture: a repo on its main branch, with an uncommitted change that the work does not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/package.json <<'EOF'
{"type":"module","scripts":{"test":"node --test"}}
EOF
cat > shop/price.js <<'EOF'
export const price = (total, member) => (member && total >= 50 ? total * 0.9 : total);
EOF
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the shop"
echo 'Opening hours: 9 to 5' >> shop/README.md
