---
name: workspace-clear-files
description: Clears Workflow Files. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: a .lucid folder without the workflows the user chose to clear
  version: 0.1.0
  status: active
---
Input: the workflow to clear, or all of them. With neither, the user chooses from the list.

1. Find `.lucid/` in the state root, which all worktrees of a repo share. In a git repo, it is the first path that `git worktree list --porcelain` prints; if that entry is `bare`, or is not a folder with a checkout, use `git rev-parse --show-toplevel`. With no repo, it is the working folder. If it does not exist, say that there is nothing to clear, and stop. If `.lucid` is a symbolic link, say where it points, and stop. Done when you have the folder's full path.
2. List every workflow folder in it. For each, give its files, those in `tickets/` and `decisions/` included, and, from the opening lines of each file, its `status`, `updated` and `next`. Note each `.claim` folder: a session may be at work on that ticket. List anything else in `.lucid/` apart from its `.gitignore` as "not a workflow". Run `git -C <state root> ls-files .lucid` to find files that git tracks. If a ticket names a branch, note it when `git worktree list` still shows it. Done when every entry is listed.
3. Match the input to the list. If it names no workflow, or a name that is not there, ask the user to choose one, several or all. Done when each chosen entry is on the list.
4. Ask the user to confirm, even when the request already said to delete. Show the full path of each chosen folder, mark each workflow that has an `open` file, a claimed ticket or a worktree that still exists, and say that files git does not track cannot be restored. Then wait. Delete nothing before the user says yes to this list. If the user says no, stop. Done when the user answered.
5. Delete exactly the confirmed folders, each by its full path, with no wildcard. Delete a "not a workflow" entry only when the user confirmed it by name. When nothing but `.gitignore` is left, delete `.lucid/` too. Never delete a worktree or a branch: they can hold unmerged work. Done when each confirmed path is gone.
6. Report what was deleted and what is left, with any worktree that the cleared workflows named. Done when the report matches a new listing of `.lucid/`.
