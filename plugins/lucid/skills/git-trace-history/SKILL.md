---
name: git-trace-history
description: Traces facts in git state and history. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: facts about a repo from its status, its diffs and its history, each with the command or commit behind it, and nothing changed
  version: 0.1.1
  status: active
---
## North star

The question has an answer that anyone can check by running the same command or opening the same commit.

## Moves

Input: a question that the state or the history of a repo can answer.

1. Check the input. If it asks to change a branch, a commit or a pull request, say so and stop: the Front Door routes the request. Done when the input is a question.
2. Answer it by its kind:
   - _What changed?_ Fix the range. Take the start that was named, otherwise the point where the branch left the main branch, found with `git merge-base`, and say which. Check that the start exists and that the diff is not empty. Take in uncommitted work and new files when the request asks for them, or when they are all there is. Give one command that prints the whole diff, and the commits in it. For a pull request, read its commits and its text with the host's tool, such as `gh`.
   - _What is the state?_ Use `git status` for uncommitted work, with `--ignored --untracked-files=normal` when the question is what a removal would lose, `git ls-files` for what git tracks, and `git worktree list` and `git branch` for what exists.
   - _What changes most?_ Count the files in `git log --name-only` over a stated period, and which ones change together. Leave out lock files and generated files.
   - _Who or what changed this, and why?_ Follow the line with `git log -L` or `git blame`, past commits that only move or format code, to the commit that gave it its meaning.
   - _Which commit broke it?_ You need a check that fails now, and a commit where it passes. Run `git bisect run` with the check in a new worktree in a temporary folder, so that the user's checkout stays as it is, and remove that worktree afterwards. Confirm the result: the check passes on the commit before, and fails on the one found.

   Done when the question has its answer.
3. Give each fact with the command or the commit that shows it. Say what the history cannot show, such as a shallow clone or a squashed merge. Done when the answer is given and the checkout is as it was.

## Invariants

- Change nothing: the checkout is as it was when the answer is given.
- Give each fact with the command or the commit that shows it.
- Do not guess a reason that no commit states.

## Definition of done

Facts that answer the question, each with the command or commit behind it, and what the history cannot show. Stop when the answer is given.
