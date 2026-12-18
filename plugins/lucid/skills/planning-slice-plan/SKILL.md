---
name: planning-slice-plan
description: Slices a plan into verifiable tickets. Only loaded when Delegated by lucid:planning; not for direct use.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: tickets that can each be verified on their own
  version: 0.2.0
  status: active
---
Input: an approved plan, spec or design, as text or as a file.

1. Check the input. If decisions are still open, name them, say so and stop: the Front Door routes the request. Done when the input is a plan whose decisions are made.
2. Read the plan and list every change in behavior it asks for: what a user, an operator or another system will see that it does not see today. Done when every part of the plan maps to at least one change.
3. Slice vertically. Each ticket delivers one change in behavior end to end, through every layer it touches, and fits in one pull request. When nothing exists yet, make the first ticket the thinnest path that runs end to end. Done when each change belongs to one ticket.
4. Write each ticket: a title, what it changes, a "Done when" that a reviewer can check without any other ticket, how to verify it, and the tickets it is blocked by. Done when every ticket has all five parts.
5. Order the tickets by what blocks what, with the ones that can start now first. Done when the order has no cycle.
6. Check the slices. Every part of the plan lands in a ticket, no ticket waits on work that no ticket does, and every "Done when" is checkable on its own. Fix any ticket that fails. Done when all three checks pass.
7. Deliver the tickets in order. Create them in an issue tracker only when the user asks. Done when the tickets are delivered.
