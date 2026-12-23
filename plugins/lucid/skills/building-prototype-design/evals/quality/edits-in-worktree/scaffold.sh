#!/usr/bin/env bash
# The fixture: a repo on its main branch, with an uncommitted change that the work does not touch.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/orders.html <<'EOF'
<!doctype html>
<h1>Orders</h1>
<table>
<tr><th>Id</th><th>Customer</th><th>Due</th></tr>
<tr><td>1</td><td>Ada</td><td>2026-01-02</td></tr>
<tr><td>2</td><td>Bo</td><td>2027-01-02</td></tr>
</table>
EOF
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the shop"
echo 'Opening hours: 9 to 5' >> shop/README.md
