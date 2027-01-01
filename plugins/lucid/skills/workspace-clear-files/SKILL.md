---
name: workspace-clear-files
description: Clears Missions. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: a home of Missions without the ones the user chose to delete
  version: 0.10.0
  status: active
  requires: lucid:git
---
## North star

Exactly the Missions that the user confirmed are gone, and no work was lost with them.

## Moves

Input: the Mission to delete, or all of them. With neither, the user chooses from the list.

1. Read [the workflow file reference](references/workflow-files.md), and find the home of Missions, `~/.lucid/missions/` unless the user names another. If it does not exist or is empty, say so. If it is a symbolic link, say where it points. If the user means a `.lucid/` folder in a project, say that earlier versions made it, that Lucid no longer uses it, and that they can delete it or move it themselves. After each of these, stop. Done when you have the home's full path.
2. List every Mission in it. For each, give its goal, its repos, its files, those in its folders included, and, from the opening lines of each file, its `status`, `updated` and `next`, and for a `dropped` one the reason from its log. Note each `.claim` folder: a session may be at work on that ticket. An entry that holds only worktrees, in `worktrees/` or directly in it, has no `mission.md`, because `lucid:git` made it: list it by its repos and branches. A `mission.md` that is empty or cut makes it a damaged Mission: say so. List anything else as "not a Mission". If a ticket names a branch, ask `lucid:git` whether a worktree of its repo still has it. Done when every entry is listed.
3. Match the input to the list. If it names no Mission, or a name that is not there, ask the user to choose one, several or all. "All" means every Mission of every project, so say that. Done when each chosen entry is on the list.
4. Look for code in each chosen entry: every folder in it, at any depth, that holds a `.git` file or folder is a checkout. Ask `lucid:git` what each one holds that would be lost: uncommitted changes, untracked files, and commits on a branch that is not proven to be merged. A squash or a rebase merge counts when `lucid:git` finds the last commit of the branch in the merged pull request, so a commit made after that does not. For a repo of its own, such as a clone, that means commits on any branch, and stashes, that its remote does not have. When a Mission is `dropped`, the user gave its work up, so commits on a branch of a worktree do not stop the request: the branch stays in its repo. If a checkout holds any other such work, or git cannot check it, such as without a connection to the host of the pull request, refuse the whole request. Name the Mission, the full path of the checkout, its branch, and the files and commits. Name the ways out: commit and merge the work, push it if it is a clone, have `lucid:git` repair a broken worktree, discard it themselves, or, when only commits on a branch stand in the way and they no longer want the goal, give up the Mission first. Offer to delete the other entries as a new request, and stop. Ask `lucid:git` also for the git-ignored files that cannot plainly be rebuilt, such as `.env` or a local database. They do not stop the request: step 5 names them. Ask it too which branches that the Mission or a note in `artifacts/` names still exist in their repo, and which are not merged. Done when no checkout holds work that stops the request, and its ignored files are known, or the user has the refusal.
5. Ask the user to confirm, even when the request already said to delete. Show the full path of each chosen Mission, mark each one that has an `open` file, a claimed ticket or a worktree that still exists, name each worktree that goes with it and each ignored file from step 4 by its path, and say that this deletes them for good. Name each handoff in `handoffs/` by its path, `status` and `next`, and each version in `artifacts/` by its letter, title and question, also one that was set aside, and say that they go too. Name each branch that stays in its repo, and say which of them hold unmerged work, because the notes on them are deleted. If the user says no, stop. Done when the user answered.
6. Delete exactly the confirmed entries. First do step 4 again for them, because work can arrive while the user decides, and ask again if it finds an ignored file that the user has not seen. For each version with a folder `artifacts/.<name>.run/` whose note has a `reach` other than `folder` or `ports`, Lucid started it without a wall, so first ask the user to save what they have open in any app that it opened, such as a browser or an editor, and wait for the answer. Stop each version that Lucid runs, one for each folder `artifacts/.<name>.run/`, with [stop.ts](scripts/stop.ts): `bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/stop.ts" "<full path of artifacts/<name>.md>"`. If one cannot be stopped, leave its Mission in place and say why. Then Delegate the removal of each worktree in them to `lucid:git`, with the ignored files that the user said yes to, and with the word that the user gave up the Mission, if they did. It keeps the branch. If git refuses one, leave its Mission in place and say why. Then delete each folder. Done when each confirmed path is gone or explained.
7. Report what was deleted and what is left, with any worktree and each branch that the deleted Missions named. Done when the report matches a new listing of the home.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Delete nothing before the user says yes to the list of full paths, with the handoffs in them and the ignored files that cannot plainly be rebuilt, even when the request already said to delete.
- A checkout that holds work that would be lost, or that git cannot check, stops the whole request: keep every chosen entry in place, also when the user says to delete it anyway.
- Delete each folder by its full path, with no wildcard.
- Delete a "not a Mission" entry only when the user confirmed it by name.
- Keep the home itself, every branch, and every worktree outside the Mission.

## Definition of done

The home of Missions without the ones the user chose to delete, and a report of what was deleted and what is left that matches a new listing; or the refusal, with the work that stands in the way. Stop when the report is given, there is nothing to delete, or the user says no.
