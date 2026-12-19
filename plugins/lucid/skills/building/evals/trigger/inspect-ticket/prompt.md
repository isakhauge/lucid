---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
review this diff against its ticket before I merge it.

Ticket: Refunds. A support agent can refund part of a paid order. The refund is above zero and never more than what is left after earlier refunds. Each refund is written to the audit log with the agent's id. Orders that are not paid cannot be refunded.

```diff
diff --git a/src/orders/refund.js b/src/orders/refund.js
new file mode 100644
--- /dev/null
+++ b/src/orders/refund.js
@@ -0,0 +1,17 @@
+import { db } from "../db.js";
+import { audit } from "../audit.js";
+
+export async function refund(orderId, amount, agent) {
+  const order = await db.orders.find(orderId);
+  if (order.status === "cancelled") throw new Error("cannot refund");
+  if (amount < 0) throw new Error("bad amount");
+  if (amount > order.total) throw new Error("too much");
+  order.refunds.push({ amount, at: Date.now() });
+  await db.orders.save(order);
+  await audit.write("refund", { orderId, amount });
+  if (order.refunds.length > 3) {
+    await db.customers.flag(order.customerId, "many-refunds");
+  }
+  return order;
+}
+
diff --git a/src/api/routes.js b/src/api/routes.js
--- a/src/api/routes.js
+++ b/src/api/routes.js
@@ -1,9 +1,15 @@
 import { createOrder, getOrder } from "../orders/orders.js";
+import { refund } from "../orders/refund.js";
 
 export function routes(app) {
   app.post("/orders", async (req, res) => res.json(await createOrder(req.body)));
   app.get("/orders/:id", async (req, res) => res.json(await getOrder(req.params.id)));
+  app.post("/orders/:id/refunds", async (req, res) => {
+    const order = await refund(req.params.id, req.body.amount, req.user);
+    res.json(order);
+  });
 }
diff --git a/test/refund.test.js b/test/refund.test.js
new file mode 100644
--- /dev/null
+++ b/test/refund.test.js
@@ -0,0 +1,9 @@
+import test from "node:test";
+import assert from "node:assert";
+import { refund } from "../src/orders/refund.js";
+
+test("refunds part of an order", async () => {
+  const order = await refund("o1", 500, { id: "a1" });
+  assert.equal(order.refunds.length, 1);
+});
```
