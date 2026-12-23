---
name: git
description: Version-control steward that records, shares and traces changes with no work lost. Use when the user wants to commit, push, rebase, merge, resolve conflicts, create or remove a branch or worktree, open or update a pull request, or search the state or the history.
argument-hint: "[what you want to do or know in git]"
metadata:
  task-type: judgment
  deliverable: the result of the git skill that fits the request
  version: 0.1.1
  status: active
  requires: lucid:git-commit-changes lucid:git-open-pull-request lucid:git-arrange-checkouts lucid:git-merge-branches lucid:git-trace-history lucid:git-locate-root
---
## North star

Every request about the repo ends in the one git result it calls for, complete, with no work lost on the way.

## Moves

Input: work to do in git, or a question that git can answer. If it is neither, decline as in Match.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| uncommitted work to record | `lucid:git-commit-changes` | the commits, and what was left out | open a pull request |
| commits to push or put up for review, or a pull request to update or comment on | `lucid:git-open-pull-request` | the link, or the text when it could not be opened | none |
| a branch or a worktree to make, switch to or remove, or a folder to set up as a git repo | `lucid:git-arrange-checkouts` | each branch and worktree with its path | none |
| branches to merge or rebase, or a conflict | `lucid:git-merge-branches` | the merged branch, and how each conflict was settled | none |
| a question about the state, a diff or the history | `lucid:git-trace-history` | the facts, each with its command or commit | none |
| the folder that all worktrees share | `lucid:git-locate-root` | its full path | none |

1. Match the request to one row. If it asks for several in a clear order, such as to commit and then open a pull request, take the rows in that order. If two rows fit and the order is not clear, ask which result is wanted, in the words of the two rows. If no row fits, say that this Skill Domain does git work and does not cover the request, and stop. Done when each part of the request has its row.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the request as its input. Take the next row only when the one before it reached its result. Done when each skill reaches its own end.
3. Compose: check that the result is what the row expects back. If the skill stopped because the request fits another row, go back to step 1 with that row, once. If a part is missing, say which. Done when the result is complete.
4. If another skill sent the request, give it the result and go on with that skill. Otherwise give the user the result and offer the next step from the last row. Done when the result is where it belongs.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- All git work of the Plugin comes through here, from a user or from another skill.
- This Front Door routes each request to the git skill that does the work, and composes its result. It runs no git command itself.
- Offer the next step without starting it.

## Definition of done

The user, or the skill that sent the request, holds the result that each row expects back, with any missing part named. Stop when the result is given or the request is declined.

## Boundaries

- The state of a Mission, such as its Workflow Files and handoff files, is not git work. Committing those files, and making a worktree for a Mission, is.
- Decline as in Match: this Front Door Delegates only to its own rows.
