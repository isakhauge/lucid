---
name: workspace-clear-files
description: Clears Missions. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: a home of Missions without the ones the user chose to clear
  version: 0.1.0
  status: active
  requires: lucid:git
---
Input: the Mission to clear, or all of them. With neither, the user chooses from the list.

1. Read [the workflow file reference](references/workflow-files.md), and find the home of Missions, `~/.lucid/missions/` unless the user names another. If it does not exist or is empty, say that there is nothing to clear, and stop. If it is a symbolic link, say where it points, and stop. If the user means a `.lucid/` folder in a project, say that earlier versions made it, that Lucid no longer uses it, and that they can delete it or move it themselves, and stop. Done when you have the home's full path.
2. List every Mission in it. For each, give its goal, its repos, its files, those in `tickets/`, `decisions/` and `scratch/` included, and, from the opening lines of each file, its `status`, `updated` and `next`. Note each `.claim` folder: a session may be at work on that ticket. List anything else as "not a Mission". If a ticket names a branch, ask `lucid:git` whether a worktree of its repo still has it. Done when every entry is listed.
3. Match the input to the list. If it names no Mission, or a name that is not there, ask the user to choose one, several or all. "All" means every Mission of every project, so say that. Done when each chosen entry is on the list.
4. Ask the user to confirm, even when the request already said to delete. Show the full path of each chosen Mission, mark each one that has an `open` file, a claimed ticket or a worktree that still exists, and say that the files cannot be restored. Then wait. Delete nothing before the user says yes to this list. If the user says no, stop. Done when the user answered.
5. Delete exactly the confirmed folders, each by its full path, with no wildcard. Delete a "not a Mission" entry only when the user confirmed it by name. Keep the home itself. Never delete a worktree or a branch, also not one that lies inside a Mission: they can hold unmerged work. Leave such a Mission in place and say why. Done when each confirmed path is gone or explained.
6. Report what was deleted and what is left, with any worktree that the cleared Missions named. Done when the report matches a new listing of the home.
