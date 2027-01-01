---
name: git-arrange-checkouts
description: Arranges worktrees. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: the branches and worktrees that the work needs, made or removed with no work lost
  version: 0.6.1
  status: active
---
## North star

The branches and worktrees that the work needs are in place, and everything that existed before is still there or was given up knowingly.

## Moves

Input: a branch or a worktree to make, to switch to, to repair or to remove, or a folder that needs a git repo.

1. Check the input. If it asks to bring the work of one branch into another, or to record uncommitted work, say so and stop: the Front Door routes the request. If there is no git repo, say so and stop, unless the request is to set one up: then run `git init -b main` in that folder, commit nothing, and go to step 6. Done when you know which branches and worktrees should exist afterwards.
2. Look at what exists: the current branch, uncommitted work, all branches and all worktrees. If uncommitted work would be moved or hidden, say what it is and ask what to do with it. If the folder of a worktree is gone, git does not work in it, an `index.lock` lies in it, or most of its files are staged as deleted, follow [the repair reference](references/repair.md) first. Done when nothing can be lost.
3. To make a branch, start it from the point that was named, otherwise from the main branch, and say which. For the newest state of a branch that is also on the host, run `git fetch` first, and start from the host's when it is ahead. Name it in the form that the project's other branches use. If the name is taken, ask before you use that branch again, unless the request says to use that same branch. Done when the branch starts at the right commit.
4. To make a worktree, put it at the path that the request names, on a branch of its own. Without a path, use `~/.lucid/missions/<branch>/worktrees/<repo>/`, with `-` for each `/` in the branch. Leave out `worktrees/` when `~/.lucid/missions/<branch>/` holds a checkout directly, or a `mission.md` without the line `layout: 2`. If the user names another home for Missions, in the request or in instructions such as `CLAUDE.md`, use that one instead of `~/.lucid/missions/`. If something exists at that path, say what it is and ask. Git allows a branch in only one worktree. Run the command even when you expect a sandbox to refuse it, because only its output settles that. If a sandbox does refuse it, ask to run the same command outside the sandbox, where the platform allows that. The refused command may have made the branch already: then use that branch. If it still fails, show the error and the command that the user can run. Say what a fresh checkout lacks, such as installed packages or a local settings file. Done when the worktree is on its branch.
5. To remove a worktree, first check that it holds no uncommitted work and that its branch is merged. Check the branch with [merged.ts](scripts/merged.ts), which also knows squash and rebase merges: `bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/merged.ts" "<full path of the repo>" <branch>...`, with `--into=<branch>` before the path when the work went into another branch than the main one. Only `merged` and `no work` allow the removal. With any other answer, or when the script cannot run and `git merge-base --is-ancestor` does not prove the merge, leave the worktree and give the reason word for word. Never settle it by comparing files or commit messages. The branch need not be merged when the request says that the user set this version aside ("tossed" it) by name, or gave up ("dropped") its Mission: a request to clean up, or to remove a worktree, does not say that. Then look for what `git worktree remove` deletes without a warning. Leave the worktree, and say why, when its last commit is on no branch, when a folder in it has a `.git` of its own, or when `git ls-files -v` marks a file that is there with `S` or a small letter, because git hides changes to it. Then run `git status --porcelain --ignored --untracked-files=normal` in it for the git-ignored files. Packages such as `node_modules` and build output can be rebuilt. Name every other ignored file, such as `.env` or a local database, by its path and without its contents, and, once every other worktree is handled, ask whether to delete it. Look inside an ignored folder when its name does not settle this. Without a yes, leave the worktree. Otherwise use `git worktree remove`. If git refuses, show why and leave it. When the request names the local branch too, delete it afterwards with `git branch -d`. Git does not see a squash: if it refuses, use `-D` only when `merged.ts`, run again, says `merged` or `no work`. Done when what is left is listed.
6. Give back each branch and worktree with its full path and its start, or the new repo and that it has no commit yet, and what was left in place and why. For a branch that is not merged, add its last commit. Done when the report is given.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Never stash or discard uncommitted work unasked.
- Never copy a file that holds a secret without asking.
- Remove a worktree with `git worktree remove`, never with `--force`.
- Delete a git-ignored file that cannot plainly be rebuilt only after a yes to that file by name, from the user or passed on by the skill that sent the request. A yes to the removal alone is not enough.
- Delete a branch only when the request names it and its work is merged, give its last commit in the report, and leave the one on the host.
- Push nothing.

## Definition of done

Each branch and worktree that should exist does, or is removed, with no work lost. The report gives each one with its full path and its start, and what was left in place and why. Stop when the report is given.
