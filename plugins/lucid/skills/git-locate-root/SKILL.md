---
name: git-locate-root
description: Locates the folder all worktrees share. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: the full path of the one folder that all worktrees of a repo share, or of the working folder when there is no repo
  version: 0.1.1
  status: active
---
## North star

Whoever asked has the one path that is the same from every worktree of the repo.

## Moves

Input: a request for the folder that all worktrees of a repo share, such as the path that a Mission records for the repo.

1. Run `git worktree list --porcelain` and take the first path it prints: the main worktree. If the command fails because there is no repo, take the working folder and go to step 3. Done when you have a path.
2. Check it. If that entry is `bare`, or is not a folder with a checkout, as can happen in a submodule, use `git rev-parse --show-toplevel` instead. Done when the path is a folder with a checkout.
3. Give back the full path, and whether it belongs to a repo. Done when the path is given.

## Invariants

- Change nothing.
- Give the full path.

## Definition of done

The full path of the folder that all worktrees share, or of the working folder when there is no repo, and whether it belongs to a repo. Stop when the path is given.
