---
name: workspace-toss-version
description: Tosses a version. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: one version of an Artifact set aside with its reason and no work lost, or back beside the others
  version: 0.6.0
  status: active
  requires: lucid:git lucid:workspace-show-artifacts
---
## North star

The version that the user named is out of the way, and they can have it back as it was.

## Moves

Input: a version to set aside, with the user's reason if they gave one, or a version to bring back. A user who says "toss" means to set it aside.

1. Read [the artifact reference](references/artifacts.md) and [the workflow file reference](references/workflow-files.md). Find the note of the version in the Mission that the request names or this session works in, otherwise in the home of Missions. A letter alone, such as "version A", means the question on top of the gallery, the one with the newest note. For a version to bring back it means any rejected one. If none fits, or more than one does, ask which, with the title and the question of each. Done when the user's words fit exactly one note.
2. To bring a version back, go to step 6. To set it aside, set the note to `rejected` and add the line for it, as the artifact reference says. If the user gave no reason, write none and do not ask. If it was rejected before and only its worktree stayed, leave that line as it is and go on. If the version has a page and no worktree, go to step 7. Done when the note holds the verdict.
3. A version in code has a worktree, which its note names. If its folder is gone, go to step 7. If it is not a worktree inside the Mission, such as the user's own checkout, leave it as it is, say so, and go to step 7. If a folder `.<name>.run/` is beside the note and its `reach` is not `folder` or `ports`, Lucid started it without a wall, so first ask the user to save what they have open in any app that it opened, such as a browser or an editor, and wait for the answer. Then stop the version with [stop.ts](scripts/stop.ts), which ends only what Lucid started for it: `bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/stop.ts" "<full path of the note>"`. If that fails, or the user started it themselves, ask them to stop it, and never guess a program from its name or its port. Done when nothing runs from the worktree.
4. If the worktree holds uncommitted work, first look whether the repo has commit checks. If it has, they can run code that the version changed while it ran: show the user the changed files, and ask whether to commit. Say in the question that a check can also run ignored files, such as those in `node_modules`, which this list does not show. Without a yes, the worktree stays: go to step 7. Then Delegate one commit of it to `lucid:git`, on the branch of the version. Have git run only from the top folder of the worktree. Say that it is unfinished work to keep as it stands: no file is changed so that a check passes, and no check is skipped. If a check refuses the commit, or the commit leaves a file out, the worktree stays: go to step 7. Done when all the work is on the branch, or the worktree stays.
5. Delegate the removal of the worktree to `lucid:git`, and say that the user set this version aside by name, so its branch need not be merged. Pass on a yes to delete an ignored file, such as `.env`, only when the user gave it for that file by name: the wish to set it aside is no such yes. Without that yes, or if git refuses, the worktree stays. Done when the worktree is gone and its branch is still there, or you know why it stays.
6. To bring a version back, set its note to open again, as the artifact reference says. Another version that is chosen stays chosen. If the note names a branch and its worktree is gone, Delegate a worktree to `lucid:git`, on that same branch, at the path that it had. If the branch is gone too, say so, and ask whether to start one from the commit in the note. Say what a new worktree lacks, such as packages or `.env`, and give the command that starts the version. Start nothing. Done when the version is as it was, or the user knows what is missing.
7. For a version in code, add the line on its branch to the note, and its change to "Repos" in `mission.md`. Add one line to the log of the Mission. Then Delegate the gallery to `lucid:workspace-show-artifacts`. Done when the notes match what is on disk.
8. Report the version by its letter, title and question, and what became of it. For code, name the branch and the commit. If the worktree stays, give its full path, the reason, the output of the check or the ignored files, and what the user can do next. Say how to bring back a version that was set aside. Done when the report is given.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Set aside only the version that the user named. A choice for one version removes no worktree of another.
- Delete no page, no note and no branch. The branch stays until the user deletes it.
- Never skip a commit check, force a removal or delete a file so that a removal goes through.
- Follow the references for each line that you write, and leave every earlier line as it is.

## Definition of done

The note of one version says `rejected` and its worktree is gone or explained, or it says `none` again and the version can be looked at or started; and the gallery shows it. Stop when the report is given.
