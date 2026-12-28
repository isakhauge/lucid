# Repair a worktree

Look first, then say what you found. Do only the row that fits, and lose nothing: no `--force`, and no `git worktree prune`, which also drops worktrees on a disk that is not connected.

| Found | Repair |
|---|---|
| Git lists the worktree, and its folder is gone | Ask whether it was deleted or moved. Moved: `git worktree repair <new path>`. Deleted: say that its commits are on the branch, and that uncommitted changes went with the folder. Then `git worktree remove <old path>` drops only the entry of git, and you make the worktree again at the same path, on the same branch. |
| Git does not work in it, because its repo was moved | Find the repo by the path that the request gives, or ask for it. There, run `git worktree repair <path of each worktree>`, which changes only the links. If the repo was deleted and not moved, change nothing and say so: the files in the worktree are still there. |
| An `index.lock` | Look whether a git command runs in this repo, wait a minute and look again. If one runs, leave it. Otherwise ask whether to delete exactly that file. Then look at the next row. |
| Most files are staged as deleted | If the user deleted them, change nothing. Otherwise a checkout was stopped halfway: `git reset` makes the index new and keeps each file. `git ls-files --deleted` then names the files that were never written: restore exactly those with `git restore`. |

At the end, run `git status` in the worktree. Show what it still lists, such as a file that was written only in part, and ask what to do with it.
