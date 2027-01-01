---
name: git
description: "Version-control steward that records, shares and traces changes with no work lost. Use when the user wants to commit, push, rebase, merge, resolve conflicts, create or remove a branch or worktree, open or update a pull request, search the state or the history, or learn when and why code changed."
compatibility: Some steps run a script that needs Bun 1.3.8 or newer.
---

## North star

Every request about the repo ends in its one git result, complete, with no work lost.

## Moves

Input: work to do in git, or a question that git can answer. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| uncommitted work to record | [git-commit-changes](references/git-commit-changes.md) | the commits, and what was left out | open a pull request |
| commits to push or put up for review, or a pull request to update, comment on or merge | [git-open-pull-request](references/git-open-pull-request.md) | the link, or the text when it could not be opened | none |
| a branch or worktree to make, switch to, repair or remove, or a repo to set up | [git-arrange-checkouts](references/git-arrange-checkouts.md) | each branch and worktree with its path | none |
| branches to merge or rebase, or a conflict | [git-merge-branches](references/git-merge-branches.md) | the merged branch, and how conflicts were settled | none |
| a question about the state, a diff or the history | [git-trace-history](references/git-trace-history.md) | the facts, each with its command or commit | none |
| the folder all worktrees share | [git-locate-root](references/git-locate-root.md) | its full path | none |

1. Match the request to one row. If it asks for several in a clear order, such as a commit and then a pull request, take them in that order. If two rows fit in no clear order, ask which result is wanted, in the rows' words. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when each part of the request has its row, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. Done when each skill has ended.
3. Compose: check the result against what the row expects. If the skill stopped because another row fits, go back to step 1 with it, once. If a part is missing, say which. Done when the result is complete.
4. If another skill sent the request, give it the result and go on with that skill. Otherwise give it to the user and offer the last row's next step, without starting it. Done when the result is where it belongs.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- All git work of Lucid comes through here.
- This Front Door runs no git command itself. Before a worktree is removed, read [git-arrange-checkouts](references/git-arrange-checkouts.md) for its checks: git deletes an ignored `.env` without a warning.

## Definition of done

The user, or the skill that sent the request, holds each row's result, or the request is settled. Stop then.

## Boundaries

- Committing a Mission's files, or making its worktree, is git work. Its state is not.
