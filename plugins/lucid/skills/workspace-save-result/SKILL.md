---
name: workspace-save-result
description: Saves a result. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Workflow File that holds a result in full, in a form that a later session can go on from
  version: 0.1.1
  status: active
  requires: lucid:git
---
## North star

A later session can go on from the file alone, with the result in full and every earlier entry still there.

## Moves

Input: a result to save, with the name of its file, such as `plan.md`, and whether it is complete. Or a worktree that a skill made or removed for a Mission: then take steps 2, 5, 6 and 8 only.

1. Check the input. If the result is permanent, such as an ADR, a Glossary entry or a document for the repo, say that it does not go here, and stop. Done when the input is a result that a later step needs.
2. Read [the workflow file reference](references/workflow-files.md). Use the folder of the Mission that this session already resumed or chose. Otherwise list the home of Missions, `~/.lucid/missions/` unless the user names another, and take the one with the same goal, or a new name that is not taken. Done when you have the file's full path.
3. If the platform cannot write files, or the user wants no file, save nothing, say so, and go to step 8. If the Mission has no `mission.md`, open it: write that file in the reference's form, with the goal and the repo, if there is one. Delegate to `lucid:git` for the path of the repo's main checkout and the current branch. If the home of Missions lies inside a repo and has no `.gitignore`, write one there with the one line `*`. Done when the Mission has its `mission.md`.
4. If the result is Tickets that a skill filed, their files are written: go on with step 5, and skip step 7. If the file exists, read it, and change it as the reference says: replace the opening lines, add what is new with its date, and leave every earlier entry as it is. Use an edit, not a new copy of the file. Otherwise write it in the reference's form. Done when a newcomer could go on from the file alone, and no earlier entry is gone or reworded.
5. Do the same with `mission.md`. Compare its "Repos" with the repo that this session works in: when its path or its current branch is not there, ask `lucid:git` for both and add a line, and keep the lines of the other repos. Do the same for a worktree made or removed. Then set `updated`, `next` and `status`, and add one line to its log on what was found, decided or tried, with the file that holds it. Done when "Repos" names this session's repo and branch, if there is one, and `next` says where the whole work goes on.
6. Search both files for secrets and personal data, and redact what you find as the secrets rule says. Done when a search of them finds no secret and no personal data.
7. When this save opened the Mission, or added a repo that it did not have, ask the user once whether the work in that repo gets a worktree of its own. Say what each choice means: a worktree keeps the current checkout free, and starts without the uncommitted changes there. Skip the question without a repo, when the request already answers it, when this session already works in a worktree of the Mission, or when nobody is there to ask. On a yes, Delegate to `lucid:git` a worktree at the path in the Mission that the reference gives, on a new branch named after the goal. Then add it to "Repos", and say that the work in that repo goes on there. Add the answer to the log, also a no. Done when the question is answered and recorded, or skipped.
8. Give back the file's path and its `status`, and the path of a new worktree. The skill that made the result also gives the result itself in its reply. Done when the path is given.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Leave every earlier entry as it is: none is gone or reworded.
- Write the result in full, not a summary of it.
- Follow [the secrets rule](references/secrets.md) for everything in the result's file and in `mission.md`.
- A Mission is `done` only when its goal is reached.

## Definition of done

One Workflow File that holds the result in full, in the reference's form, and a `mission.md` whose `next` says where the whole work goes on; for a worktree made or removed, only the updated `mission.md`; or nothing saved, with the reason. Stop when the path and its `status`, or that reason, are given.
