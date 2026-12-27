---
name: planning-slice-plan
description: Slices a plan into tickets. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: tickets that can each be verified on their own
  version: 0.5.1
  status: active
  requires: lucid:workspace lucid:tracking
---
## North star

Anyone can take the next ticket, build it, and prove it done without waiting for another one.

## Moves

Input: an approved plan, spec or design, as text or as a file.

1. Check the input. If decisions are still open, name them and stop before you look for the plan: the Front Door routes the request. If it is not loaded in this session, load the Front Door of this Skill Domain with the Skill tool now, and give it the request with those decisions. Done when the input is a plan whose decisions are made.
2. Delegate to `lucid:workspace` to resume the plan's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then read the plan and list every change in behavior it asks for: what a user, an operator or another system will see that it does not see today. Done when every part of the plan maps to at least one change.
3. Slice vertically. Each ticket delivers one change in behavior end to end, through every layer it touches, and fits in one pull request. When nothing exists yet, make the first ticket the thinnest path that runs end to end. Two cases need another shape:
   - The code resists the change: put a ticket that reshapes the code, with no change in behavior, before the tickets it makes easy.
   - One mechanical change reaches so many places that no single ticket can leave the checks green, such as a renamed column or a new type for a shared value: use expand and contract. The first ticket introduces the replacement while the original still works, the next ones move the callers in batches, and the last one removes the original. Each batch is blocked by the first ticket, and the last ticket by every batch.

   Done when each change belongs to one ticket.
4. Write each ticket: a title, what it changes in behavior, not a list of files or code that goes out of date, a "Done when" that a reviewer can check without any other ticket, how to verify it, and the tickets it is blocked by. Done when every ticket has all five parts.
5. Order the tickets by what blocks what, with the ones that can start now first. Done when the order has no cycle.
6. Choose where the tickets are built, and give the reason in one line. The default is one worktree that the tickets share, one ticket after another. The skill that builds makes it, and the user's own checkout stays as it is. Give a ticket its own git worktree and branch only when that pays for one more checkout and its setup:
   - it can run at the same time as another ticket, and the two change different files; or
   - it is long or risky, and the other tickets must not wait for it.

   Any one of these keeps the tickets in the shared worktree:
   - the tickets change the same files;
   - the tickets need one exclusive resource, such as a database or a port.

   Without a git repo, the tickets are built in the project's folder, also with "Checkout: shared". A blocked ticket's worktree starts only after its blockers are merged. Add a line to each ticket: "Checkout: shared", or "Checkout: worktree, branch `<branch>`". Done when every ticket has its line and the reason is given.
7. Check the slices. Every part of the plan lands in a ticket, no ticket waits on work that no ticket does, and every "Done when" is checkable on its own. Fix any ticket that fails. Done when all three checks pass.
8. Deliver the tickets in order, with the checkout choice and its reason first. Delegate to `lucid:tracking` to file each one in the Mission's `tickets/`, and in an issue tracker only when the user asks. Done when the reply and the files hold the tickets.
9. Ask the user whether a ticket is too large, too small or blocked by the wrong one, and update the files from the answer. End each reply from step 8 on with how to start, in plain words: "To start, say: build ticket 01", with the number of the first ticket that can start now. Done when the question is asked, each change the user wants is in the files, and the reply ends with how to start.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Slice only a plan whose decisions are all made, also when the user says to slice it anyway: tickets built on a guess have to be written again.
- Each ticket fits in one pull request, and delivers one change in behavior end to end. Only the two cases of step 3 take another shape: a ticket that reshapes the code first, and the tickets of expand and contract.
- The checkout is a decision only: create no worktree or branch.
- File tickets in an issue tracker only when the user asks.
- Each ticket has the line "Checkout: shared", or "Checkout: worktree, branch `<branch>`".

## Definition of done

Tickets that can each be verified on their own, in order, with the checkout choice and its reason first, in the reply and in the Mission's `tickets/`. Stop when the user was asked about their size and order, each change they want is in the files, and the reply ends with how to start.
