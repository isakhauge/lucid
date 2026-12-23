#!/usr/bin/env bash
# The fixture: a chosen mockup, and a project whose page changed after the mockup was made.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
cat > shop/orders.js <<'EOT'
// The orders page. An order is { id, customer, due }, and due is a date such as 2026-12-31.
const row = (order) => `<tr class="order"><td>${order.id}</td><td>${order.customer}</td><td>${order.due}</td></tr>`;

export const ordersPage = (orders, today) =>
  `<link rel="stylesheet" href="shop.css"><h1>Orders</h1><table class="orders">${orders.map(row).join("")}</table>`;
EOT
cat > shop/orders.test.js <<'EOT'
import { test } from "node:test";
import assert from "node:assert/strict";
import { ordersPage } from "./orders.js";

test("the page has a row for each order", () => {
  const html = ordersPage([{ id: 1, customer: "Test One", due: "2030-01-02" }], "2030-01-01");
  assert.match(html, /<td>Test One<\/td>/);
});
EOT
cat > shop/shop.css <<'EOT'
.orders { width: 100%; }
.order td { padding: 8px; }
.warning { color: #a5371f; }
EOT
git -C shop add -A
git -C shop commit -q -m "Add the orders page"
commit=$(git -C shop rev-parse --short HEAD)
at=.lucid/missions/late-orders
mkdir -p "$at/artifacts"
cat > "$at/mission.md" <<EOT
---
status: open
updated: 2026-12-22
next: build the chosen version in the project
---
# Late orders are easy to spot

## Repos

- $PWD/shop, branch \`main\`

## Log

- 2026-12-22: made two versions of the orders page, in artifacts/
EOT
note() {
  cat > "$at/artifacts/late-orders-$1.md" <<EOT
---
status: $2
updated: 2026-12-22
next: $3
question: How should the orders page show late orders?
verdict: $4
source: $PWD/shop at $commit, from orders.js and shop.css, with invented orders
---
# $5

$6
$7
EOT
}
note a done none chosen "Late orders first" "Late orders sit in a group of their own at the top, under a heading with their number. The rest of the list follows under On time." "
- 2026-12-22: Chosen, because the late orders are at the top"
note b done none rejected "A mark on the row" "The list keeps its order, and a late order carries a mark." "
- 2026-12-22: Rejected: A was chosen, because the late orders are at the top"
cat > "$at/artifacts/late-orders-a.html" <<'EOT'
<!doctype html><title>Mockup: Orders</title><p>Mockup</p><h1>Orders</h1>
<h2 style="color:#a5371f">Late (2)</h2><table style="width:100%"><tr><td>1041</td><td>Ada Berg</td><td>2026-12-12</td></tr><tr><td>1043</td><td>Harbor Café</td><td>2026-12-15</td></tr></table>
<h2>On time (1)</h2><table style="width:100%"><tr><td>1050</td><td>Bo Lind</td><td>2026-12-28</td></tr></table>
EOT
echo '<!doctype html><title>Mockup: Orders</title><p>Mockup</p><h1>Orders</h1><table><tr><td>1041</td><td>Ada Berg</td><td style="color:red">late</td></tr></table>' > "$at/artifacts/late-orders-b.html"
sed -i.bak 's/<h1>Orders<\/h1>/<h1>Orders<\/h1><p class="filter">All customers<\/p>/' shop/orders.js
rm shop/orders.js.bak
git -C shop commit -qam "Add a filter by customer"
