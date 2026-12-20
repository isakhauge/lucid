---
name: building-deliver-tickets
description: Delivers a set of tickets on one branch. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one integration branch with every ticket built, checked and reviewed
  version: 0.1.0
  status: active
  requires: lucid:building-implement-change lucid:building-inspect-changes lucid:git lucid:tracking lucid:workspace
---
Input: a set of tickets with what blocks what, as Workflow Files or in an issue tracker.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it is one ticket, or a plan with no tickets yet, or if the tickets leave a decision open, say so and stop: the Front Door routes the request. If the project has no git repo, say that this skill needs one, and stop. Done when the input is a set of tickets that can be built.
2. Delegate to `lucid:tracking` for the tickets, their order and the ones that are ready. Read the project's domain documents, as [the domain document reference](references/domain-docs.md) says. Read every ticket and the plan behind them. If tickets wait for each other in a circle, or a ticket has no "Done when", say which and stop. Done when you know which tickets are ready.
3. Show the user the order, which tickets can run at the same time, the name of the integration branch, and where it starts. Say that the skill makes commits and branches in this repo and worktrees in the tickets' Mission, and pushes nothing. All git work in the steps below goes through `lucid:git`. Ask it for uncommitted changes in the current checkout, and if there are any, say what they are and ask what to do with them. Wait for a yes. Done when the user agreed.
4. Delegate the integration branch to `lucid:git`, from the agreed start, and run the project's checks on it. Done when the branch exists and you know which checks fail before any work.
5. Build each ready ticket, at most three at a time, following its "Checkout" line:
   - "Checkout: worktree": Delegate a worktree to `lucid:git`, on a branch of its own from the tip of the integration branch, at `<repo>-<branch>/` in the folder of the tickets' Mission, with `-` for each `/`. Without a Mission, as with tickets from an issue tracker, name no path. Have `lucid:workspace` record the worktree in the Mission, and give it to a subagent. Tell the subagent the paths of the ticket and the plan, not a copy of them, and tell it to load `lucid:building-implement-change` with the Skill tool and have the result committed on its branch.
   - "Checkout: current", or no subagent available: build it on the integration branch yourself with `lucid:building-implement-change`, one ticket after another.

   The session that builds a ticket claims it. Done when the ticket's own "Done when" holds, with its output as evidence.
6. Delegate each merge of a finished branch into the integration branch to `lucid:git`, one at a time, with the paths of the tickets behind both sides, and run the checks after each merge. If the intents of two tickets conflict, stop that ticket and ask the user. Done when the merged branch passes every check that passed in step 4, and the ticket is closed.
7. Ask `lucid:tracking` which tickets are ready now, and repeat steps 5 and 6. If a ticket fails twice, leave it open with what went wrong, and go on with those that do not wait for it. Done when no ticket is ready.
8. Delegate the review of the whole branch, from its start, to `lucid:building-inspect-changes`. Fix each finding that breaks a documented rule or the spec, and run the checks again. Done when each such finding is fixed or explained.
9. Delegate to `lucid:git` the removal of the worktrees made in step 5 whose branch is merged, and have `lucid:workspace` record each removal. Keep the branches. Done when only worktrees with unmerged work are left.
10. Report the integration branch, each ticket with its state, the checks, the open findings, and any worktree that is left. Push or open a pull request only when the user asks, and Delegate it to `lucid:git`. Done when the report is given.
