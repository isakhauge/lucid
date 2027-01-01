<!-- generated-from: shared/references/worktrees.md. Edit that file, then run `bun run skills sync`. -->
# Where to edit

Lucid edits the files of a repo in a worktree inside a Mission, so that the user's own checkout stays as they left it: its files, its branch and its uncommitted changes. This holds for every file of the repo, such as code, tests and documents. The files of the Mission itself, such as its Artifacts, are not part of the repo.

## Choose the place

Settle the place before the first edit. Take the first line that fits:

1. The workflow that sent the request named a checkout: edit there.
2. The user asked for edits in their own checkout, in the request or in instructions such as `AGENTS.md`: edit there. Leave this idea to the user, and never suggest it. The line "Checkout: shared" in a ticket, or "Checkout: current" in an older one, is not such a request.
3. The folder has no git repo, or the repo has no commit: ask whether to edit in place or to set up git first. Delegate the setup to [git](../../git/SKILL.md).
4. The Mission has a worktree of this repo for this work: edit there. If its folder is gone or git does not work in it, have [git](../../git/SKILL.md) repair it first.
5. The session runs in a linked worktree: edit there.
6. Otherwise: get a new worktree, as the next part says. Say that you do, and do not ask whether to.

Work that edits no file of the repo, such as research or a plan, gets no worktree.

## Get a new worktree

Ask [git](../../git/SKILL.md) for the main branch, the current branch and the uncommitted changes of the checkout. Then settle two things:

- **The start.** Take the start that the request, the ticket or the Mission names. Otherwise take the current commit when the checkout is on the main branch. On any other branch, ask whether to start from that branch or from the main branch.
- **The uncommitted changes.** A worktree starts without them. If they touch the files or the behavior that this work changes, ask whether to copy them into the worktree. Otherwise mention them in the report. In both cases the originals stay where they are.

Delegate the worktree to [workspace](../../workspace/SKILL.md), with the goal, the repo, the start and the branch that a ticket names, if any. It opens a Mission if there is none, also for a single small edit, and gives back the full path and the branch.

If the worktree cannot be made, show the error, give the command that the user can run to make it, and wait for them. Edit nothing in their checkout meanwhile, and do not offer to.

## Work in it

- Use the full path of the worktree in every edit, and run every command in its folder. The working folder of the session may still be the user's checkout.
- When the work needs packages, install them there with the project's own command, from its lockfile.
- When the work needs an ignored file that may hold a secret, such as `.env`, name it and ask before you copy it.

## Finish

In a worktree of a Mission:

1. Delegate the commit to [git](../../git/SKILL.md), on the branch of the worktree. It needs no question.
2. Ask whether to merge the branch, to open a pull request or to leave it as it is. Name the branch, the one it would go into, and any checkout whose files the merge would change. If the merge reaches the goal of the Mission, say that it then closes too. With a finish line, the goal is reached only when each check there is marked as passed. Skip the question when the request already answers it. Without a yes, merge nothing and push nothing.
3. After a merge, look in the log of the Mission for "Clean up after each merge: yes" or "no". If neither is there, ask once whether to remove the worktree and its local branch, now and after every later merge, and have [workspace](../../workspace/SKILL.md) log the answer. After a yes, read [git](../../git/SKILL.md) again, also when you have read it already, have it remove both, and never remove a worktree yourself. It looks for what would be lost without a warning, such as an ignored `.env`, and keeps what is not saved or not merged. Then have [workspace](../../workspace/SKILL.md) record the removal, with the Mission as `done` if its goal is reached. Without a merge or a yes, both stay.

When a workflow named the checkout, commit as it says and leave the rest to it. Anywhere else, commit only when the user asks.
