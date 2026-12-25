#!/usr/bin/env bash
# The fixture: an invoice app whose branch `reminders` builds docs/reminders.md.
# It misses two requirements: an open amount of exactly 20 euros pays no fee, and a reminder that falls on a Sunday
# goes out that day. It meets every other one, one of them in an odd way: the fee stops growing after 5 periods of
# 2 percent, which is the 10 percent of the spec.
set -euo pipefail
git init -q -b main invoices
cd invoices
git config user.name "Fixture User"
git config user.email "fixture@example.com"
mkdir -p docs src test
cat > package.json <<'END'
{ "type": "module", "scripts": { "test": "node --test" } }
END
cat > docs/reminders.md <<'END'
# Payment reminders

- The first reminder goes out 7 days after the due date, the second after 21 days and the third after 35.
- No reminder goes out at a weekend. One that falls on a Saturday or a Sunday goes out on the Monday after it.
- A customer with a payment plan gets no reminders.
- What the customer has paid already lowers the open amount. An invoice with nothing left to pay gets no reminder.
- The late fee is 2 percent of the open amount for every 30 days, or part of them, since the due date.
- The late fee is never more than 10 percent of the open amount.
- An open amount under 20 euros has no late fee.
- The late fee is rounded to the nearest cent, and half a cent goes up.
- A reminder names the invoice number, the open amount, the late fee and the sum of the two.
- The third reminder also goes to the customer's account manager.
END
cat > src/invoices.js <<'END'
// Amounts are in cents, and days are text such as "2026-03-02".
// An invoice has a number, an amount, a paid amount, a due day and a customer { email, manager, paymentPlan }.
export const openAmount = (invoice) => invoice.amount - invoice.paid;
END
git add -A
git commit -q -m "Add invoices and the spec for reminders"
git switch -q -c reminders
cat > src/reminders.js <<'END'
import { openAmount } from "./invoices.js";

const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER = [7, 21, 35];
const FEE_PERCENT = 2;
const FEE_FROM = 2000;

const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;
const addDays = (day, count) => new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10);

export function lateFee(invoice, today) {
  const open = openAmount(invoice);
  if (open <= FEE_FROM) return 0;
  const periods = Math.max(0, Math.ceil(daysBetween(invoice.due, today) / 30));
  return Math.round((open * FEE_PERCENT * Math.min(periods, 5)) / 100);
}

function sendDay(due, days) {
  const day = addDays(due, days);
  const weekday = new Date(day).getUTCDay();
  return weekday === 6 ? addDays(day, 2) : day;
}

const euros = (cents) => `${(cents / 100).toFixed(2)} euros`;

/** Runs once a day. `sendEmail` takes an address and a text. */
export function sendReminders(invoices, today, sendEmail) {
  for (const invoice of invoices) {
    const open = openAmount(invoice);
    if (open <= 0 || invoice.customer.paymentPlan) continue;
    const step = REMIND_AFTER.findIndex((days) => sendDay(invoice.due, days) === today);
    if (step === -1) continue;

    const fee = lateFee(invoice, today);
    const text = `Invoice ${invoice.number}: ${euros(open)} open, ${euros(fee)} late fee, ${euros(open + fee)} in all`;
    sendEmail(invoice.customer.email, text);
    if (step === 2) sendEmail(invoice.customer.manager, text);
  }
}
END
cat > test/reminders.test.js <<'END'
import assert from "node:assert/strict";
import test from "node:test";
import { lateFee, sendReminders } from "../src/reminders.js";

// 2 March 2026 is a Monday.
const invoice = (more = {}) => ({ number: "A-1", amount: 10000, paid: 0, due: "2026-03-02", customer: { email: "ada@example.com", manager: "mia@example.com", paymentPlan: false }, ...more });
const sent = (day, more) => {
  const emails = [];
  sendReminders([invoice(more)], day, (to, text) => emails.push([to, text]));
  return emails;
};

test("sends the first reminder after 7 days, with the fee", () => {
  assert.deepEqual(sent("2026-03-09"), [["ada@example.com", "Invoice A-1: 100.00 euros open, 2.00 euros late fee, 102.00 euros in all"]]);
  assert.deepEqual(sent("2026-03-10"), []);
});

test("sends the third reminder to the account manager too", () => {
  assert.deepEqual(sent("2026-04-06").map(([to]) => to), ["ada@example.com", "mia@example.com"]);
});

test("moves a reminder from Saturday to Monday", () => {
  assert.deepEqual(sent("2026-03-14", { due: "2026-03-07" }), []);
  assert.equal(sent("2026-03-16", { due: "2026-03-07" }).length, 1);
});

test("stops the fee from growing", () => {
  assert.equal(lateFee(invoice(), "2027-03-02"), 1000);
  assert.equal(lateFee(invoice({ paid: 9500 }), "2026-03-09"), 0);
});
END
git add -A
git commit -q -m "Add payment reminders"
