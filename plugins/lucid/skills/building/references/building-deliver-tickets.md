# building-deliver-tickets

Delivers tickets.

## North star

The user gets the work in small finished pieces, can judge and merge each one alone, and knows the state of every ticket that is not merged.

## Moves

Input: a set of tickets with what blocks what, as Workflow Files or in an issue tracker, or one that is built and waits for its final check.

1. Check the input. Built work that waits for its final check goes to step 7, also when it is one ticket or none. If it is one ticket to build, a plan with no tickets yet, or if the tickets leave a decision open, say so and stop: the Front Door routes the request. If the project has no git repo, say that it needs one, and stop. Done when the input is a set of tickets that can be built.
2. Delegate to [tracking](../../tracking/SKILL.md) for the tickets, their order and the ones that are ready. Read the project's domain documents, as [the domain document reference](domain-docs.md) says. Read every ticket and its plan. If tickets wait in a circle, or one has no "Done when" or holds more than one change, say which and stop. If an earlier run stopped halfway, have [tracking](../../tracking/SKILL.md) take over its claimed tickets, and go on with the branches and worktrees that they name. A ticket whose next step is the merge was reviewed: take it back, also when nobody holds it, and after step 3 go to step 6 with it. If the user, or a claim after "into", names another branch to merge into, it takes the place of the main branch. Done when you know which tickets are ready.
3. Show the user the order, and which tickets can run at the same time. Ask for one yes to it, to commits, branches and worktrees in the tickets' Mission, and, if the repo has a host, to pushing each ticket's branch and opening its pull request. Say that you ask about each merge later, alone. Put the clean-up question of [the worktree reference](worktrees.md) beside it, and settle any uncommitted changes as it says. Done when the user agreed.
4. Build each ready ticket on a branch and in a worktree of its own, from the newest main branch. Delegate the worktree to [git](../../git/SKILL.md), at `<repo>-<branch>/`, with `-` for each `/`, in `worktrees/` of the Mission, or directly in one without `layout: 2`, and have [workspace](../../workspace/SKILL.md) record it. If the ticket names a worktree that still exists, go on there. If the user asked for edits in their own checkout, make the branch there, and build one ticket after another. Give a subagent the paths of the ticket and the plan, not a copy, and tell it to read and follow [building-implement-change](building-implement-change.md), by its full path, to take each link there as relative to the file it stands in, to have the result committed on its branch, and to leave the ticket claimed. Without subagents, do this yourself.

   The session that builds a ticket claims it, and is the only one that writes to it until it has reported back or ended. After that, only you do. For a repair, say that this run holds the claim. Done when the ticket's own "Done when" holds, with its output as evidence.
5. Take the ticket through the one review, as [the check rule](checks.md) says. Whoever built it repairs it. With something serious left, it is not offered: give it back with your question, as in step 6. Done when nothing serious is left, or the user was asked.
6. Offer it for merge. Have [git](../../git/SKILL.md) open its pull request, or without a host use the branch, and have [tracking](../../tracking/SKILL.md) give the ticket back, with the merge as its `next` and `waits-for: you`, before you ask, because a question can end the turn. If another ticket can start, start it first. Then ask for this one merge, in a question of its own: the ticket, its link or branch, what changes for the user, how to see it, what the review found, and any checkout whose files the merge changes. After the yes, have [tracking](../../tracking/SKILL.md) claim it again and [git](../../git/SKILL.md) merge it. If it conflicts, have the newest main branch merged into the ticket's branch, run the checks, and only if they pass, have a pull request's branch pushed and merge. Then have [tracking](../../tracking/SKILL.md) close the ticket, with its evidence and the commit on the main branch. Then clean up, as the worktree reference says: read [git](../../git/SKILL.md) again for it, and never remove a worktree yourself. A question from the clean-up waits for the end of step 9. If the merge breaks a check, have [git](../../git/SKILL.md) undo it. If the intents of two tickets conflict, give that ticket back with the conflict, and ask the user. Done when it is merged and closed, or says what it waits for.
7. Ask [git](../../git/SKILL.md) which offered branches the user merged on the host: that was their yes, so close those tickets and clean up in the same way. Ask [tracking](../../tracking/SKILL.md) which tickets are ready now, and repeat steps 4 to 6. If a ticket cannot be built, give it back with what went wrong, as in step 6. Without an answer to a question, go on only with tickets that do not depend on it. Done when no ticket can start.
8. When every ticket is closed, do the final check, as the check rule says. Done when each check of the finish line has its result, or a ticket is still open.
9. Have [tracking](../../tracking/SKILL.md) give back each ticket that this run still holds, with what it waits for. Clean up each merged worktree that is still there. Report each ticket with its state and its merge, the final check with its proof, the open findings, the Later list, and why any worktree is left. Only then ask what the clean-up left open. If an older run put all tickets on one branch, ask what happens to that branch. Done when the user has the report.

## Invariants

- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Wait for the user's yes before the first branch or commit.
- All git work goes through [git](../../git/SKILL.md).
- Build at most two tickets at a time. Start one only when it changes no file that a ticket in work, or one that waits for its merge, changes too.
- Each merge needs a yes of its own. One given before the ticket was finished, or to everything, is none.
- Close a ticket only when its change is merged and the checks pass there.
- Leave the user's checkout as it is, unless they asked for edits there.

## Definition of done

Each ticket merged on its own, or left open with what it waits for; the final check when none is open; and the report. Stop then.
