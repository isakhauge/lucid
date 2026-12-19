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
2. Read [the workflow file reference](references/workflow-files.md), and resume the plan's workflow if one is saved. Then read the plan and list every change in behavior it asks for: what a user, an operator or another system will see that it does not see today. Done when every part of the plan maps to at least one change.
3. Slice vertically. Each ticket delivers one change in behavior end to end, through every layer it touches, and fits in one pull request. When nothing exists yet, make the first ticket the thinnest path that runs end to end. Done when each change belongs to one ticket.
4. Write each ticket: a title, what it changes, a "Done when" that a reviewer can check without any other ticket, how to verify it, and the tickets it is blocked by. Done when every ticket has all five parts.
5. Order the tickets by what blocks what, with the ones that can start now first. Done when the order has no cycle.
6. Choose where the tickets are built, and give the reason in one line. The default is the current checkout, one ticket after another. Give a ticket its own git worktree and branch only when that pays for a second checkout and its setup:
   - it can run at the same time as another ticket, and the two change different files; or
   - it is long or risky, and the current checkout must stay usable meanwhile.

   Any one of these keeps the tickets in the current checkout:
   - the project has no git repo;
   - the tickets change the same files;
   - the tickets need one exclusive resource, such as a database or a port.

   A blocked ticket's worktree starts only after its blockers are merged. Add a line to each ticket: "Checkout: current", or "Checkout: worktree, branch `<branch>`". This is a decision only: create no worktree or branch. Done when every ticket has its line and the reason is given.
7. Check the slices. Every part of the plan lands in a ticket, no ticket waits on work that no ticket does, and every "Done when" is checkable on its own. Fix any ticket that fails. Done when all three checks pass.
8. Deliver the tickets in order, with the checkout choice and its reason first, and save them to the Workflow File `tickets.md`. Create them in an issue tracker only when the user asks. Done when the reply and the file hold the tickets.
