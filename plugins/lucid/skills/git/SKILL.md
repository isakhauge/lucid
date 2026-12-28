---
name: git
description: Version-control steward that records, shares and traces changes with no work lost. Use when the user wants to commit, push, rebase, merge, resolve conflicts, create or remove a branch or worktree, open or update a pull request, search the state or the history, or learn when and why code changed.
argument-hint: "[such as: commit my changes and open a pull request]"
metadata:
  task-type: judgment
  deliverable: the result of the git skill that fits the request
  version: 0.4.0
  status: active
  requires: lucid:git-commit-changes lucid:git-open-pull-request lucid:git-arrange-checkouts lucid:git-merge-branches lucid:git-trace-history lucid:git-locate-root
---
## North star

Every request about the repo ends in its one git result, complete, with no work lost.

## Moves

Input: work to do in git, or a question that git can answer. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| uncommitted work to record | `lucid:git-commit-changes` | the commits, and what was left out | open a pull request |
| commits to push or put up for review, or a pull request to update or comment on | `lucid:git-open-pull-request` | the link, or the text when it could not be opened | none |
| a branch or worktree to make, switch to, repair or remove, or a repo to set up | `lucid:git-arrange-checkouts` | each branch and worktree with its path | none |
| branches to merge or rebase, or a conflict | `lucid:git-merge-branches` | the merged branch, and how each conflict was settled | none |
| a question about the state, a diff or the history | `lucid:git-trace-history` | the facts, each with its command or commit | none |
| the folder all worktrees share | `lucid:git-locate-root` | its full path | none |

1. Match the request to one row. If it asks for several in a clear order, such as a commit and then a pull request, take them in that order. If two rows fit in no clear order, ask which result is wanted, in the rows' words. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when each part of the request has its row, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the request as its input. Take the next row once the one before is done. Done when each skill reaches its own end.
3. Compose: check the result against what the row expects. If the skill stopped because another row fits, go back to step 1 with it, once. If a part is missing, say which. Done when the result is complete.
4. If another skill sent the request, give it the result and go on with that skill. Otherwise give it to the user and offer the last row's next step, without starting it. Done when the result is where it belongs.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- All git work of the Plugin comes through here, from a user or another skill.
- This Front Door only routes and composes. It runs no git command itself.

## Definition of done

The user, or the skill that sent the request, holds each row's result, or the request is settled. Stop then.

## Boundaries

- Committing a Mission's files, and making a worktree for one, is git work. Its state is not: no row fits.
