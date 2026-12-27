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

Input: a result to save, with the name of its file, such as `plan.md`, and whether it is complete. Or a repo that needs a worktree to edit in, with the goal and the start. Or a worktree that a skill made or removed for a Mission, or a Mission to close, drop or open again: then take steps 2, 5 and 6 only.

1. Check the input. If the result is permanent, such as an ADR, a Glossary entry or a document for the repo, say that it does not go here, and stop. Done when the input is one of the above.
2. Choose the Mission. Use the folder of the Mission that this session already resumed or chose. Otherwise list the home of Missions, `~/.lucid/missions/` unless the user names another, and take the one with the same goal, or a new short kebab-case name that is not taken, such as `offline-sync`. If the platform cannot write files, or the user wants no file, save nothing, say so, and go to step 6. Done when you have the Mission's full path.
3. For a worktree, settle the branch. If the Mission's `mission.md` names a worktree for this work whose folder still exists, take that one and go to step 6. The worktree of a version of a design is for that version alone, so another version, or other work, gets a new one. Otherwise do not ask whether to make one, and choose:
   - If the request names a branch, or the Mission has recorded one for this work, use that branch. If the repo's main checkout has it checked out, make a new branch from its tip.
   - For a version of a design, make a new branch with the name of the version, such as `late-orders-b`.
   - Otherwise make a new branch, named after the goal, from the start that the request names.

   Done when the branch and its start are settled.
4. Open the Mission, make the worktree and save a new result in one step with [mission.ts](scripts/mission.ts). It changes no file that exists but `mission.md`. For a file that exists, Tickets that a skill filed, or a file in a folder of the Mission, go to step 5. First redact secrets and personal data in the text, as the secrets rule says. Then run it with the lines that apply:

   ```
   bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/mission.ts" "<full path of the Mission>/<file>.md" <<'END-OF-RESULT'
   goal: <one sentence, for a new Mission>
   repo: <full path of the repo or working folder>
   new-branch: <the branch to make>
   from: <where it starts>
   status: <open or done, for the result>
   next: <where the whole work goes on>
   log: <what was found, decided or tried>

   <the result in full, without opening lines>
   END-OF-RESULT
   ```

   For a branch that exists, write `branch:` instead of the two lines for a new one. Without a result, the file is `mission.md`, and nothing follows these lines. Keep the quotes around `END-OF-RESULT`, and use another word if the result holds it. After `refused:`, change the request if that settles it, such as with another name for the Mission. Otherwise ask the user. If a sandbox stops it, ask to run the same command outside the sandbox, where the platform allows that. If it cannot run, such as without Bun, or fails, say so in one line and do what is missing as [the single steps](references/by-hand.md) say. Mark an earlier "no" to a worktree in the log as superseded, as in step 5. Done when each thing is there.
5. Do the rest by hand, in the form of [the workflow file reference](references/workflow-files.md), which you read now. If the file exists, read it, replace the opening lines, add what is new with its date, and leave every earlier entry as it is. Use an edit, not a new copy of the file. The note of a file in `artifacts/` has the form in [the artifact reference](references/artifacts.md). If the Mission has no `mission.md`, open it with the script first. Then do the same with `mission.md`. When its "Repos" lacks the repo that this session works in, by its path or its current branch, ask `lucid:git` for both and add a line, and keep the lines of the other repos. Do the same for a worktree made or removed. When only the `status` of the Mission changes, leave "Repos" as it is. Set `updated`, `next` and `status`, and add one line to its log on what was found, decided or tried, with the file that holds it. To drop a Mission or to open it again, write the lines that the reference gives, with the user's reason. If they gave none, ask for it. Then search what you wrote for secrets and personal data, and redact it. Done when a newcomer could go on from the files alone, no earlier entry is gone or reworded, and the search finds nothing.
6. Give back the file's path and its `status`, and for a worktree its full path and its branch, with what the script says that it lacks or that stays in the checkout. For a dropped Mission, say that it is no longer offered, that its files, worktrees and branches stay, and that they can have it opened again or cleared. The skill that made the result also gives the result itself in its reply. Done when the path is given.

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
