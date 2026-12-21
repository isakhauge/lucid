---
name: git-arrange-checkouts
description: Arranges branches and worktrees. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: the branches and worktrees that the work needs, made or removed with no work lost
  version: 0.1.0
  status: active
---
Input: a branch or a worktree to make, to switch to or to remove.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it asks to bring the work of one branch into another, or to record uncommitted work, say so and stop: the Front Door routes the request. If there is no git repo, say so and stop. Done when you know which branches and worktrees should exist afterwards.
2. Look at what exists: the current branch, uncommitted work, all branches and all worktrees. If uncommitted work would be moved or hidden, say what it is and ask what to do with it. Never stash or discard it unasked. Done when nothing can be lost.
3. To make a branch, start it from the point that was named, otherwise from the main branch, and say which. Name it in the form that the project's other branches use. If the name is taken, ask before you use that branch again. Done when the branch starts at the right commit.
4. To make a worktree, put it at the path that the request names, otherwise next to the repo's folder and not inside it, on a branch of its own. If something exists at that path, say what it is and ask. Git allows a branch in only one worktree. Say what a fresh checkout lacks, such as installed packages or a local settings file, and never copy a file that holds a secret without asking. Done when the worktree is on its branch.
5. To remove a worktree, first check that it holds no uncommitted work and that its branch is merged. Then use `git worktree remove`, never with `--force`. Keep the branch. Delete a branch only when the user asks, with `git branch -d`, which refuses one that is not merged. If git refuses, show why and leave it. Done when what is left is listed.
6. Give back each branch and worktree with its full path and its start, and what was left in place and why. Push nothing. Done when the report is given.
