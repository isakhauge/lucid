# When the change is a ticket

## Before you build

A ticket file given by its path needs no search for its Mission: the Mission is the folder above `building/tickets/`, or above `tickets/` in an older one. Read `mission.md` there yourself. Its "Repos" names each repo with its branch and its worktree, if there is one. An entry marked as superseded no longer holds.

Read the ticket, and have [tracking](../../tracking/SKILL.md) claim it for the branch and the checkout you will build in, which also checks that it is ready and still fits the code and the plan. If it no longer fits, say what changed, and ask before you build. If the workflow that builds a set of tickets says that its run holds the claim, go on without a new one.

If the ticket has "Progress", go on from there, in the checkout that holds the work, and run its checks again before you rely on them.

If the claim names another path or branch than the checkout you settled, have [tracking](../../tracking/SKILL.md) correct it.

## After each proven step

Have [tracking](../../tracking/SKILL.md) save the progress: what holds now and by which test, the branch, the last commit, what is not committed, and what comes next.

## After the review

Settle the ticket through [tracking](../../tracking/SKILL.md):

- _You build it alone_: close it once its branch is merged, or at once where no merge follows, such as in the user's own checkout or without a git repo. The result is what changed, its evidence and where the change is. Until then, and while something serious is left, give it back, with the merge or your question as its `next` and `waits-for: you`. Do that before you ask, because a question can end the turn.
- _You build it for a set of tickets_: leave it open and claimed, and save its review as its next step. That workflow gives it back before it asks about the merge, and closes it after.
