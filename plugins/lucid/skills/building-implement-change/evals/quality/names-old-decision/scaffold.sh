#!/usr/bin/env bash
# The fixture: a project, and a Mission whose plan decided against what the request asks for.
set -euo pipefail
git init -q -b main shop
git -C shop config user.name "Fixture User"
git -C shop config user.email "fixture@example.com"
echo '{"type":"module","scripts":{"test":"node --test"}}' > shop/package.json
echo 'export const reminder = (bill) => `Your bill ${bill.id} is due on ${bill.due}.`;' > shop/mail.js
cat > shop/mail.test.js <<'EOF'
import { test } from "node:test";
import assert from "node:assert/strict";
import { reminder } from "./mail.js";

test("the reminder names the bill and the day", () => {
  assert.equal(reminder({ id: 7, due: "2030-01-02", amount: 90 }), "Your bill 7 is due on 2030-01-02.");
});
EOF
git -C shop add -A
git -C shop commit -q -m "Add the reminder mail"
at=.lucid/missions/reminders
mkdir -p "$at/planning"
cat > "$at/mission.md" <<EOF
---
status: open
updated: 2026-01-12
next: check whether late payments fall
layout: 2
---

# Fewer customers pay late

## Repos

- $PWD/shop, branch \`main\`

## Log

- 2026-01-12: settled the plan of the reminder mail, in planning/plan.md
EOF
cat > "$at/planning/plan.md" <<'EOF'
---
status: done
updated: 2026-01-12
next: build the reminder mail
---

# The reminder mail

## Decisions

- 2026-01-12: Decided: a reminder never shows the amount. Why: others in the family read the mail. Rejected: show the amount, because of that.
EOF
