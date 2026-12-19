---
name: git
description: Does all git work. Use when asked to commit, push, rebase, resolve conflicts, set up a worktree, open a pull request, create issues, or search the history.
argument-hint: "[what you want to do or know in git]"
metadata:
  task-type: judgment
  deliverable: the result of the git skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:git-commit-changes lucid:git-open-pull-request lucid:git-file-issues lucid:git-arrange-checkouts lucid:git-merge-branches lucid:git-trace-history lucid:git-locate-root
---
This Front Door routes each request to the git skill that does the work, and composes its result. All git work of the Plugin comes through here, from a user or from another skill. It runs no git command itself.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| uncommitted work to record | `lucid:git-commit-changes` | the commits, and what was left out | open a pull request |
| commits to push or put up for review, or a pull request to update or comment on | `lucid:git-open-pull-request` | the link, or the text when it could not be opened | none |
| bugs, ideas or saved tickets to put in an issue tracker, or an issue there to read, claim, update or close | `lucid:git-file-issues` | the link to each issue, and the duplicates | none |
| a branch or a worktree to make, switch to or remove | `lucid:git-arrange-checkouts` | each branch and worktree with its path | none |
| branches to merge or rebase, or a conflict | `lucid:git-merge-branches` | the merged branch, and how each conflict was settled | none |
| a question about the state, a diff or the history | `lucid:git-trace-history` | the facts, each with its command or commit | none |
| the folder that all worktrees share | `lucid:git-locate-root` | its full path | none |

1. Match the request to one row. If it asks for several in a clear order, such as to commit and then open a pull request, take the rows in that order. If two rows fit and the order is not clear, ask which result is wanted, in the words of the two rows. If no row fits, say that this Skill Domain does git work and does not cover the request, and stop. Done when each part of the request has its row.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the request as its input. Take the next row only when the one before it reached its result. Done when each skill reaches its own end.
3. Compose: check that the result is what the row expects back. If the skill stopped because the request fits another row, go back to step 1 with that row, once. If a part is missing, say which. Done when the result is complete.
4. If another skill sent the request, give it the result and go on with that skill. Otherwise give the user the result and offer the next step from the last row, without starting it. Done when the result is where it belongs.
