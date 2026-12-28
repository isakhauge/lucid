# When the change is a ticket

## Before you build

A ticket file given by its path needs no search for its Mission: the Mission is the folder above `building/tickets/`, or above `tickets/` in an older one. Read `mission.md` there yourself. Its "Repos" names each repo with its branch and its worktree, if there is one. An entry marked as superseded no longer holds.

Read the ticket, and have `lucid:tracking` claim it for the branch and the checkout you will build in, which also checks that it is ready and still fits the code and the plan. If it no longer fits, say what changed, and ask before you build. If the workflow that builds a set of tickets says that its run holds the claim, go on without a new one.

If the ticket has "Progress", go on from there, in the checkout that holds the work, and run its checks again before you rely on them.

If the claim names another path or branch than the checkout you settled, have `lucid:tracking` correct it.

## After each proven step

Have `lucid:tracking` save the progress: what holds now and by which test, the branch, the last commit, what is not committed, and what comes next.

## After the commit

Settle the ticket through `lucid:tracking`:

- _You build it alone_: close it, with what changed, its evidence and where the change is as the result.
- _You build it for a set of tickets_: leave it open and claimed, and save the merge into the integration branch as its next step. That workflow closes it after the merge.
