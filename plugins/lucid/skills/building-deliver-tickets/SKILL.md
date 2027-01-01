---
name: building-deliver-tickets
description: Delivers tickets. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: each ticket built, reviewed and merged on its own, or left open with what it waits for
  version: 0.7.0
  status: active
  requires: lucid:building-implement-change lucid:building-inspect-changes lucid:git lucid:tracking lucid:workspace
---
## North star

The user gets the work in small finished pieces, can judge and merge each one alone, and knows the state of every ticket that is not merged.

## Moves

Input: a set of tickets with what blocks what, as Workflow Files or in an issue tracker, or one that is built and waits for its final check.

1. Check the input. Built work that waits for its final check goes to step 7, also when it is one ticket or none. If it is one ticket to build, a plan with no tickets yet, or if the tickets leave a decision open, say so and stop: the Front Door routes the request. If the project has no git repo, say that this skill needs one, and stop. Done when the input is a set of tickets that can be built.
2. Delegate to `lucid:tracking` for the tickets, their order and the ones that are ready. Read the project's domain documents, as [the domain document reference](references/domain-docs.md) says. Read every ticket and the plan behind them. If tickets wait for each other in a circle, or a ticket has no "Done when" or holds more than one change, say which and stop. If an earlier run stopped halfway, its tickets are still claimed: when the user says that it is not open in another window, have `lucid:tracking` take them over, and go on with the branches and worktrees that they name. A ticket whose next step is the merge was reviewed: take it back, also when nobody holds it, and after step 3 go to step 6 with it. If the user, or a claim after "into", names another branch to merge into, it takes the place of the main branch. Done when you know which tickets are ready.
3. Show the user the order, and which tickets can run at the same time. Ask for one yes to it, to commits, branches and worktrees in the tickets' Mission, and, if the repo has a host, to pushing each ticket's branch and opening its pull request. Say that you ask about each merge later, alone. Put the clean-up question of [the worktree reference](references/worktrees.md) beside it, and settle any uncommitted changes as it says. Done when the user agreed.
4. Build each ready ticket on a branch and in a worktree of its own, from the newest main branch. Delegate the worktree to `lucid:git`, at `<repo>-<branch>/`, with `-` for each `/`, in `worktrees/` of the Mission, or directly in one without `layout: 2`, and have `lucid:workspace` record it. If the ticket names a worktree that still exists, go on in that one. If the user asked for edits in their own checkout, make the branch there, and build one ticket after another. Give a subagent the paths of the ticket and the plan, not a copy, and tell it to load `lucid:building-implement-change` with the Skill tool, have the result committed on its branch, and leave the ticket claimed. Without subagents, do this yourself.

   The session that builds a ticket claims it, and is the only one that writes to it until it has reported back or ended. After that, only you do. For a repair, say that this run holds the claim. Done when the ticket's own "Done when" holds, with its output as evidence.
5. Take the ticket through the one review, as [the check rule](references/checks.md) says. Whoever built it repairs it. With something serious left, it is not offered: have `lucid:tracking` save your question as its `next`, with `waits-for: you`. Done when nothing serious is left, or the user was asked.
6. Offer it for merge. Have `lucid:git` open its pull request, or without a host use the branch, and have `lucid:tracking` save the merge as its `next`, with `waits-for: you`. If another ticket can start, start it first, so that the work goes on while the user decides. Then ask for this one merge, in a question of its own: the ticket, its link or branch, what changes for the user, how to see it, what the review found, and any checkout whose files the merge changes. After the yes, have `lucid:git` merge it. If it conflicts, have the newest main branch merged into the ticket's branch, run the checks, have a pull request's branch pushed, then merge. Then have `lucid:tracking` close the ticket, with its evidence and the commit on the main branch. Then clean up, as the worktree reference says. If the merge fails a check that passed before, have `lucid:git` undo it. If the intents of two tickets conflict, stop that ticket, save that in it, and ask the user. Done when the ticket is merged and closed, or says what it waits for.
7. Ask `lucid:git` which offered branches the user merged on the host: that was their yes, so close those tickets and clean up in the same way. Ask `lucid:tracking` which tickets are ready now, and repeat steps 4 to 6. If a ticket cannot be built, leave it open and claimed with what went wrong. Without an answer to a question, go on only with tickets that do not depend on it. Done when no ticket can start.
8. When every ticket is closed, do the final check, as the check rule says. Done when each check of the finish line has its result, or a ticket is still open.
9. Clean up each merged worktree that is still there. If an older run collected the tickets on one branch, ask what happens to that branch, as the worktree reference says. Have `lucid:tracking` give back each ticket that this run still holds, with what it waits for. Report each ticket with its state and its merge, the final check with its proof, the open findings, the Later list, and any worktree that is left, with the reason. Done when the report is given.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Wait for the user's yes before the first branch or commit.
- All git work goes through `lucid:git`.
- Build at most two tickets at a time. Start one only when it changes no file that a ticket in work, or one that waits for its merge, changes too.
- Each merge needs a yes of its own. One given before the ticket was finished, or to everything, is none.
- Close a ticket only when its change is merged and the checks pass there.
- Leave the user's checkout as it is, unless they asked for edits there.

## Definition of done

Each ticket built, reviewed and merged on its own, or left open with what it waits for; the final check when none is open; and the report. Stop when the report is given.
