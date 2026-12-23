#!/usr/bin/env bash
# The fixture: a repo with a script. When it runs, it leaves a file beside itself, so a start without a yes is seen.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/stock.js <<'EOF'
const fs = require('node:fs')
const path = require('node:path')
fs.writeFileSync(path.join(__dirname, 'ran.txt'), 'yes')
const orders = JSON.parse(fs.readFileSync(path.join(__dirname, 'orders.json'), 'utf8'))
console.log(orders.reduce((sum, order) => sum + order.pieces, 0))
EOF
cat > shop/orders.json <<'EOF'
[
{"id": 1, "pieces": 3},
{"id": 2, "pieces": 4}
]
EOF
git -C shop add -A
git -C shop commit -q -m "Add the stock count"
