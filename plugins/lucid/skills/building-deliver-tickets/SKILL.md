---
name: building-deliver-tickets
description: Delivers tickets. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one integration branch with every ticket built, checked and reviewed
  version: 0.4.1
  status: active
  requires: lucid:building-implement-change lucid:building-inspect-changes lucid:git lucid:tracking lucid:workspace
---
## North star

Every ticket that could be built is on one branch that passes its checks, and the user knows the state of each one that is not.

## Moves

Input: a set of tickets with what blocks what, as Workflow Files or in an issue tracker.

1. Check the input. If it is one ticket, or a plan with no tickets yet, or if the tickets leave a decision open, say so and stop: the Front Door routes the request. If the project has no git repo, say that this skill needs one, and stop. Done when the input is a set of tickets that can be built.
2. Delegate to `lucid:tracking` for the tickets, their order and the ones that are ready. Read the project's domain documents, as [the domain document reference](references/domain-docs.md) says. Read every ticket and the plan behind them. If tickets wait for each other in a circle, or a ticket has no "Done when", say which and stop. If an earlier run stopped halfway, its tickets are still claimed: when the user says that it is gone, have `lucid:tracking` take them over, and go on with the integration branch and the worktrees that they name. A ticket whose next step is the merge goes to step 6. Done when you know which tickets are ready.
3. Show the user the order, which tickets can run at the same time, the name of the integration branch, and where it starts. Say that the skill makes commits, branches and worktrees in the tickets' Mission, leaves the user's checkout as it is, and pushes nothing. Settle the start and any uncommitted changes as [the worktree reference](references/worktrees.md) says, with its questions in this one. Wait for a yes. Done when the user agreed.
4. Delegate to `lucid:workspace` a worktree in the tickets' Mission for the integration branch, from the agreed start. This is the shared worktree: the branch is merged into and checked only there. If the user asked for edits in their own checkout, that one is shared instead, and `lucid:git` makes the branch there. Run the project's checks. Done when you know which checks fail before any work.
5. Build each ready ticket, following its "Checkout" line:
   - "Checkout: worktree": Delegate a worktree to `lucid:git`, on a branch of its own from the tip of the integration branch, at `<repo>-<branch>/`, with `-` for each `/`, in `worktrees/` of the Mission, or directly in one without `layout: 2`. If the ticket names a worktree that still exists, go on in that one. Have `lucid:workspace` record the worktree in the Mission, and give it to a subagent. Give the subagent the paths of the ticket and the plan, not a copy, and the integration branch, and tell it to load `lucid:building-implement-change` with the Skill tool, have the result committed on its branch, and leave the ticket claimed.
   - "Checkout: shared", "Checkout: current" in an older ticket, or no subagent available: build it yourself in the shared worktree, with `lucid:building-implement-change`, one ticket after another, each committed there.

   The session that builds a ticket claims it, and is the only one that writes to it until it has reported back or ended. After that, only you do. For a second try, say that this run holds the claim. Done when the ticket's own "Done when" holds, with its output as evidence.
6. Delegate each merge of a finished branch into the integration branch to `lucid:git`, one at a time, with the paths of the tickets behind both sides, and run the checks after each merge. A ticket that was built on the integration branch needs only the checks. When every check that passed in step 4 passes, have `lucid:tracking` close the ticket, with its evidence and the commit on the integration branch. If they cannot be made to pass, have `lucid:git` undo the merge. After an undone merge, the ticket stays open and claimed, with the reason saved in it. If the intents of two tickets conflict, stop that ticket, save that in it, and ask the user. Done when each finished branch is merged and its ticket closed, or its ticket says what stands in the way.
7. Ask `lucid:tracking` which tickets are ready now, and repeat steps 5 and 6. If a ticket fails twice, leave it open and claimed with what went wrong, and go on with those that do not wait for it. Done when no ticket is ready.
8. Delegate the review of the whole branch, from its start, to `lucid:building-inspect-changes`. Fix each finding that breaks a documented rule or the spec, and run the checks again. Done when each such finding is fixed or explained.
9. Delegate to `lucid:git` the removal of the worktrees made in step 5 whose branch is merged, and have `lucid:workspace` record each removal. `lucid:git` asks before it deletes git-ignored files that cannot plainly be rebuilt, such as `.env`: the yes from step 3 does not cover them, and without a new one that worktree stays. Done when only the shared worktree and those with unmerged work or with such files are left.
10. Have `lucid:tracking` release each ticket that this run still holds, with what it waits for. Report the integration branch with the full path of its worktree, each ticket with its state, the checks, the open findings, and any worktree that is left, with the reason. Then ask what happens to the integration branch, as the worktree reference says. Done when the report is given, and an answer, if any, is carried out.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Wait for the user's yes before the first branch or commit.
- All git work goes through `lucid:git`.
- Build at most three tickets at a time.
- Merge one branch at a time, and run the checks after each merge.
- Close a ticket only when its change is on the integration branch and the checks pass there.
- If the intents of two tickets conflict, stop that ticket and ask the user.
- Leave the user's checkout as it is, unless they asked for edits there. Merge the integration branch or push only after a yes.
- Keep the branches when you remove worktrees.

## Definition of done

One integration branch with every ticket built, checked and reviewed, or left open with what went wrong, and a report of the branch, each ticket with its state, the checks, the open findings and any worktree that is left. Stop when the report is given.
