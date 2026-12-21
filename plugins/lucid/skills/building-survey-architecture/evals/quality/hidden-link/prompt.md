---
tags: [quality]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as a fixture.
orders/export.js: import { writeFileSync } from "node:fs"; export const exportOrders = (orders) => writeFileSync("out/orders.txt", orders.map((o) => [o.id, o.cents, o.currency, o.day].join(";")).join("\n"));
orders/cart.js: export const cartTotal = (lines) => lines.reduce((sum, l) => sum + l.cents * l.count, 0);
billing/load.js: import { readFileSync } from "node:fs"; export const loadRows = () => readFileSync("out/orders.txt", "utf8").split("\n").map((row) => { const p = row.split(";"); return { id: p[0], amount: Number(p[1]) / 100, currency: p[2], date: p[3] }; });
billing/invoice.js: import { loadRows } from "./load.js"; export const invoices = () => loadRows().map((r) => `${r.id}: ${r.amount.toFixed(2)} ${r.currency} (${r.date})`);
web/page.js: import { cartTotal } from "../orders/cart.js"; export const page = (lines) => `<p>${(cartTotal(lines) / 100).toFixed(2)}</p>`;
history.txt, which stands in for git, because git cannot run in this folder. It holds the output of `git log --oneline --name-only`:
9c1e2aa format all files
orders/export.js
orders/cart.js
billing/load.js
billing/invoice.js
web/page.js
7d40b13 add the currency
orders/export.js
billing/load.js
51fa9e0 show the total with two decimals
web/page.js
3be77c4 amounts in cents
orders/export.js
billing/load.js
2a9d6f1 count each line in the cart
orders/cart.js
web/page.js
18c03de separate with semicolons
orders/export.js
billing/load.js
0b52e77 first version
orders/export.js
orders/cart.js
billing/load.js
billing/invoice.js
web/page.js
The home of Missions is .lucid/missions in this folder. Then run /lucid:building find out where the structure of this code is weak
