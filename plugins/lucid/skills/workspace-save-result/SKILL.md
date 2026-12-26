---
name: workspace-save-result
description: Saves a result. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Workflow File that holds a result in full, in a form that a later session can go on from
  version: 0.4.0
  status: active
  requires: lucid:git
---
## North star

A later session can go on from the file alone, with the result in full and every earlier entry still there.

## Moves

Input: a result to save, with the name of its file, such as `plan.md`, and whether it is complete. Or a repo that needs a worktree to edit in, with the goal and the start: then take steps 2, 3, 7, 6 and 8, in this order. Or a worktree that a skill made or removed for a Mission, or a Mission to close, drop or open again: then take steps 2, 5, 6 and 8 only.

1. Check the input. If the result is permanent, such as an ADR, a Glossary entry or a document for the repo, say that it does not go here, and stop. Done when the input is a result that a later step needs, a worktree to make or to record, or a Mission whose `status` changes.
2. Read [the workflow file reference](references/workflow-files.md). Use the folder of the Mission that this session already resumed or chose. Otherwise list the home of Missions, `~/.lucid/missions/` unless the user names another, and take the one with the same goal, or a new name that is not taken. Done when you have the file's full path.
3. If the platform cannot write files, or the user wants no file, save nothing, say so, and go to step 8. If the Mission has no `mission.md`, open it: write that file in the reference's form, with the goal and the repo, if there is one. Delegate to `lucid:git` for the path of the repo's main checkout and the current branch. If the home of Missions lies inside a repo and has no `.gitignore`, write one there with the one line `*`. Done when the Mission has its `mission.md`.
4. If the result is Tickets that a skill filed, their files are written: go on with step 5. If the file exists, read it, and change it as the reference says: replace the opening lines, add what is new with its date, and leave every earlier entry as it is. Use an edit, not a new copy of the file. Otherwise write it in the reference's form. The note of a file in `artifacts/` has the form in [the artifact reference](references/artifacts.md). Done when a newcomer could go on from the file alone, and no earlier entry is gone or reworded.
5. Do the same with `mission.md`. Compare its "Repos" with the repo that this session works in: when its path or its current branch is not there, ask `lucid:git` for both and add a line, and keep the lines of the other repos. Do the same for a worktree made or removed. When only the `status` of the Mission changes, leave "Repos" as it is. Then set `updated`, `next` and `status`, and add one line to its log on what was found, decided or tried, with the file that holds it. To drop a Mission or to open it again, write the lines that the reference gives, with the user's reason. If they gave none, ask for it. Done when "Repos" names this session's repo and branch, if there is one, and `next` says where the whole work goes on.
6. Search each file you wrote for secrets and personal data, and redact what you find as the secrets rule says. Done when a search of them finds no secret and no personal data.
7. Only when the request is a worktree to edit in, provide one, and do not ask whether to. If "Repos" names a worktree for this work whose folder still exists, take that one. The worktree of a version of a design is for that version alone, so another version, or other work, gets a new one. Otherwise Delegate a new one to `lucid:git`, at the path in the Mission that the reference gives, from the start that the request names:
   - If the request names a branch, or the Mission has recorded one for this work, use that branch. If the repo's main checkout has it checked out, make a new branch from its tip.
   - For a version of a design, make a new branch with the name of the version, such as `late-orders-b`.
   - Otherwise make a new branch, named after the goal.

   Then add the worktree to "Repos" and a line to the log, and set `updated`, `next` and `status`. If the log holds an earlier "no" to a worktree, mark it as superseded, as the reference says. Done when "Repos" names the worktree with its branch.
8. Give back the file's path and its `status`, and for a worktree its full path and its branch. For a dropped Mission, say that it is no longer offered, that its files, worktrees and branches stay, and that they can have it opened again or cleared. The skill that made the result also gives the result itself in its reply. Done when the path is given.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Leave every earlier entry as it is: none is gone or reworded.
- Write the result in full, not a summary of it.
- Saving a result makes no worktree and asks nothing about one.
- Follow [the secrets rule](references/secrets.md) for everything in the result's file and in `mission.md`.
- A Mission is `done` only when its goal is reached, and `dropped` only when the user says that they give it up. One that is old, quiet or replaced by another stays `open` until they say so.

## Definition of done

One Workflow File that holds the result in full, in the reference's form, and a `mission.md` whose `next` says where the whole work goes on; for a worktree, that worktree if one was asked for, and only the updated `mission.md`; for a Mission that ends or opens again, its new `status` with the reason; or nothing saved, with the reason. Stop when the path and its `status`, or that reason, are given.
