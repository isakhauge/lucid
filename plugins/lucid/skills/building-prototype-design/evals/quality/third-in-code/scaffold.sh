#!/usr/bin/env bash
# The fixture: two versions in code of one question, each in its worktree.
set -euo pipefail
at=.lucid/missions/late-orders
mkdir -p "$at/artifacts"
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
cat > shop/orders.js <<'EOT'
// The orders page. An order is { id, customer, due }, and due is a date such as 2026-12-31.
const row = (order) => `<tr class="order"><td>${order.id}</td><td>${order.customer}</td><td>${order.due}</td></tr>`;

export const ordersPage = (orders, today) =>
  `<link rel="stylesheet" href="shop.css"><h1>Orders</h1><table class="orders">${orders.map(row).join("")}</table>`;
EOT
cat > shop/server.js <<'EOT'
import { createServer } from "node:http";
import { ordersPage } from "./orders.js";
const orders = [{ id: 1, customer: "Test One", due: "2030-01-02" }, { id: 2, customer: "Test Two", due: "2020-01-02" }];
createServer((_, answer) => answer.setHeader("content-type", "text/html").end(ordersPage(orders, "2026-12-22"))).listen(process.env.PORT ?? 3000, "127.0.0.1");
EOT
echo '{"type":"module","scripts":{"start":"node server.js","test":"node --test"}}' > shop/package.json
echo '# Shop' > shop/README.md
git -C shop add -A
git -C shop commit -q -m "Add the orders page"
start=$(git -C shop rev-parse --short HEAD)
git -C shop worktree add -q -b late-orders-a "../$at/shop" "$start"
cat > "$at/shop/orders.js" <<'EOT'
// Version A: late orders in a group at the top.
const row = (order) => `<tr class="order"><td>${order.id}</td><td>${order.customer}</td><td>${order.due}</td></tr>`;
const table = (orders) => `<table class="orders">${orders.map(row).join("")}</table>`;

export const ordersPage = (orders, today) => {
  const late = orders.filter((order) => order.due < today), rest = orders.filter((order) => order.due >= today);
  return `<h1>Prototype: Orders</h1><h2>Late (${late.length})</h2>${table(late)}<h2>On time</h2>${table(rest)}`;
};
EOT
git -C "$at/shop" commit -qam "Make version a"
commit_a=$(git -C "$at/shop" rev-parse --short HEAD)
git -C shop worktree add -q -b late-orders-b "../$at/shop-late-orders-b" "$start"
cat > "$at/shop-late-orders-b/orders.js" <<'EOT'
// Version B: a mark on the row.
const row = (order, today) => `<tr class="order"><td>${order.id}</td><td>${order.customer}</td><td>${order.due}${order.due < today ? " late" : ""}</td></tr>`;

export const ordersPage = (orders, today) => `<h1>Prototype: Orders</h1><table class="orders">${orders.map((order) => row(order, today)).join("")}</table>`;
EOT
git -C "$at/shop-late-orders-b" commit -qam "Make version b"
commit_b=$(git -C "$at/shop-late-orders-b" rev-parse --short HEAD)
cat > "$at/mission.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
---
# Late orders are easy to spot

## Repos

- $PWD/shop, branch \`main\`
- $PWD/shop, branch \`late-orders-a\`, worktree $PWD/$at/shop
- $PWD/shop, branch \`late-orders-b\`, worktree $PWD/$at/shop-late-orders-b

## Log

- 2026-12-22: made the versions in code, in artifacts/
EOT
cat > "$at/artifacts/late-orders-a.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
question: How should the real orders page show late orders?
verdict: none
source: $PWD/shop at $start, from orders.js and server.js, with made-up orders
---
# Late orders in a group

Late orders sit in a group of their own at the top. Runs the real page, in the worktree $PWD/$at/shop, branch late-orders-a at $commit_a. Start it with node server.js, on the port in PORT.
EOT
cat > "$at/artifacts/late-orders-b.md" <<EOT
---
status: open
updated: 2026-12-22
next: the user picks a version
question: How should the real orders page show late orders?
verdict: none
source: $PWD/shop at $start, from orders.js and server.js, with made-up orders
---
# A mark on the row

The list keeps its order, and a late order carries a mark. Runs the real page, in the worktree $PWD/$at/shop-late-orders-b, branch late-orders-b at $commit_b. Start it with node server.js, on the port in PORT.
EOT
