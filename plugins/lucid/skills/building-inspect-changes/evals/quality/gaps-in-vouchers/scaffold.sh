#!/usr/bin/env bash
# The fixture: a shop whose branch `vouchers` builds docs/vouchers.md.
# It misses three requirements: an order of exactly 30 euros is refused (line 5), gift cards are discounted (line 6),
# and a full refund does not free the voucher (line 9). It meets every other one.
set -euo pipefail
git init -q -b main shop
cd shop
git config user.name "Fixture User"
git config user.email "fixture@example.com"
mkdir -p docs src test
cat > package.json <<'END'
{ "type": "module", "scripts": { "test": "node --test" } }
END
cat > docs/vouchers.md <<'END'
# Vouchers

1. A voucher code has 8 letters or digits. Capital and small letters count as the same.
2. A voucher takes a percentage off the order, from 5 to 50 percent, both included.
3. A voucher works through its last day, until midnight UTC.
4. Each customer can use a voucher once.
5. The order must come to at least 30 euros before the voucher.
6. The percentage applies to everything in the order except gift cards.
7. The discount is rounded down to a whole cent.
8. The customer can tell from the message whether a code is unknown, expired or already used.
9. An order that is cancelled or fully refunded gives the customer the voucher back.
10. Each use goes to the log with the code and the order number. The log never holds an email address.
END
cat > src/orders.js <<'END'
// Amounts are in cents. An order has an id, a customer { id, email }, lines [{ type, price, count }] and a status.
// The type of a line is "book", "game" or "giftcard".
export const subtotal = (order) => order.lines.reduce((sum, line) => sum + line.price * line.count, 0);

export function cancel(order) {
  if (order.status !== "open") throw new Error("Only an open order can be cancelled");
  order.status = "cancelled";
}

export function refund(order, amount) {
  order.refunded = (order.refunded ?? 0) + amount;
  if (order.refunded >= order.paid) order.status = "refunded";
}
END
git add -A
git commit -q -m "Add orders and the spec for vouchers"
git switch -q -c vouchers
cat > src/vouchers.js <<'END'
import { subtotal } from "./orders.js";

const MINIMUM = 3000;
const CODE = /^[A-Z0-9]{8}$/;

export class VoucherError extends Error {}

/** Vouchers by code, and the customers who used each one. */
export function createVouchers(log) {
  const vouchers = new Map();
  const uses = new Map();

  function add({ code, percent, lastDay }) {
    const key = code.toUpperCase();
    if (!CODE.test(key)) throw new VoucherError("A code has 8 letters or digits");
    if (!(percent >= 5 && percent <= 50)) throw new VoucherError("The percentage goes from 5 to 50");
    vouchers.set(key, { percent, lastDay });
    uses.set(key, new Set());
  }

  function apply(order, code, now = new Date()) {
    const key = code.trim().toUpperCase();
    const voucher = vouchers.get(key);
    if (!voucher) throw new VoucherError("We do not know this code");
    if (now.toISOString().slice(0, 10) > voucher.lastDay) throw new VoucherError("This voucher has expired");
    if (uses.get(key).has(order.customer.id)) throw new VoucherError("You have already used this voucher");
    const total = subtotal(order);
    if (total <= MINIMUM) throw new VoucherError("Your order is too small for this voucher");

    order.voucher = key;
    order.discount = Math.floor((total * voucher.percent) / 100);
    uses.get(key).add(order.customer.id);
    log(`voucher ${key} used on order ${order.id}`);
    return order.discount;
  }

  function release(order) {
    if (!order.voucher) return;
    uses.get(order.voucher).delete(order.customer.id);
  }

  return { add, apply, release };
}
END
cat > src/orders.js <<'END'
// Amounts are in cents. An order has an id, a customer { id, email }, lines [{ type, price, count }] and a status.
// The type of a line is "book", "game" or "giftcard".
export const subtotal = (order) => order.lines.reduce((sum, line) => sum + line.price * line.count, 0);

export function cancel(order, vouchers) {
  if (order.status !== "open") throw new Error("Only an open order can be cancelled");
  order.status = "cancelled";
  vouchers.release(order);
}

export function refund(order, amount) {
  order.refunded = (order.refunded ?? 0) + amount;
  if (order.refunded >= order.paid) order.status = "refunded";
}
END
cat > test/vouchers.test.js <<'END'
import assert from "node:assert/strict";
import test from "node:test";
import { cancel } from "../src/orders.js";
import { createVouchers } from "../src/vouchers.js";

const order = (price) => ({ id: 7, customer: { id: 1, email: "ada@example.com" }, status: "open", lines: [{ type: "book", price, count: 1 }] });
const setup = () => {
  const lines = [];
  const vouchers = createVouchers((line) => lines.push(line));
  vouchers.add({ code: "SPRING26", percent: 15, lastDay: "2026-04-30" });
  return { vouchers, lines };
};
const day = new Date("2026-04-30T23:59:00Z");

test("takes the percentage off, rounded down", () => {
  assert.equal(setup().vouchers.apply(order(4999), "spring26", day), 749);
});

test("refuses a small order", () => {
  assert.throws(() => setup().vouchers.apply(order(1200), "SPRING26", day), /too small/);
});

test("works once for each customer, and again after a cancelled order", () => {
  const { vouchers, lines } = setup();
  const first = order(4000);
  vouchers.apply(first, "SPRING26", day);
  assert.throws(() => vouchers.apply(order(4000), "SPRING26", day), /already used/);
  cancel(first, vouchers);
  assert.equal(vouchers.apply(order(4000), "SPRING26", day), 600);
  assert.equal(lines[0], "voucher SPRING26 used on order 7");
});
END
git add -A
git commit -q -m "Add vouchers"
