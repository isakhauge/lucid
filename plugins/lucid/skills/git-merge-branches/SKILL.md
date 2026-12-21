---
name: git-merge-branches
description: Merges the work of branches. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one branch that holds the work of another, with every conflict settled by what both sides intend
  version: 0.1.0
  status: active
---
## North star

One branch holds the work of both, and does what each side meant it to do.

## Principles

- A conflict is a question about intent, not about lines. Two edits that merge cleanly as text can still undo each other.

## Moves

Input: two branches to bring together, by a merge or a rebase, or one that stopped on a conflict.

1. Check the input. If the work is not committed yet, or the merge belongs in a pull request on the host, say so and stop: the Front Door routes the request. Done when you know which branch takes in which.
2. Look at the state: both branches, uncommitted work, and any merge or rebase that is unfinished. If uncommitted work is in the way, ask what to do with it. Note the commit that each branch is on, so that the way back is known. Done when you can undo the merge.
3. Choose the way. Do what was asked, otherwise what the project's history shows. Use a merge by default. Done when the way is settled.
4. Run it. Done when git reports success or a list of conflicts.
5. Settle each conflict by intent. Read both sides, and the commits, tickets or issues behind them, until you can say what each side wanted. Write the code that gives both. Done when no conflict marker is left, and each result has its reason.
6. Run the project's checks. If one fails that passed on both branches before, the merge caused it: find out why and correct it. Done when every check that passed before passes now.
7. If it cannot be finished, undo it with `git merge --abort` or `git rebase --abort`, and say what stood in the way. Done when the repo is in a normal state.
8. Give back the branch with its new commit, each conflict with how it was settled, the checks, and the commits from step 2 as the way back. Done when the report is given.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- If the intents of two sides conflict, do not choose: stop, show both, and ask.
- Never take one whole side only to make the conflict go away.
- A rebase writes new commits: use it only on a branch that nobody else has, or when the user agrees.
- Push nothing.

## Definition of done

One branch that holds the work of the other, with every conflict settled by what both sides intend and every check that passed before passing now; or the repo back in its normal state, with what stood in the way. The report gives the way back. Stop when the report is given.
