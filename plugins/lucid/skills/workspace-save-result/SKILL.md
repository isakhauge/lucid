---
name: workspace-save-result
description: Saves a result. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Workflow File that holds a result in full, in a form that a later session can go on from
  version: 0.8.1
  status: active
  requires: lucid:git
---
## North star

A later session can go on from the file alone, with the result in full and every earlier entry still there.

## Moves

Input: a result to save, with the name of its file, such as `plan.md`, and whether it is complete. Or a repo that needs a worktree to edit in, with the goal and the start. Or a worktree that a skill made or removed for a Mission: then take steps 2, 5 and 6 only. Or a Mission to close, give up or open again, or one whose goal changed: then take step 2, do what [the end of a Mission](references/ending.md) says, and go to step 6. Or a status line to give: then run the script of step 4 for `mission.md` with only `phase:`, also without a Mission, and give back its last line.

1. Check the input. If the result is permanent, such as an ADR, a Glossary entry or a document for the repo, say that it does not go here, and stop. "Save this" means your reply as it stood, word for word. If it is no longer in your context, read it in this session's transcript, in Claude Code `find ~/.claude/projects -name "$CLAUDE_CODE_SESSION_ID.jsonl"`. If you cannot, save what you know, and say in the file and to the user that it is retold. Done when the input is one of the above.
2. Choose the Mission. Use the one that this session already resumed or chose. Otherwise list the home of Missions, `~/.lucid/missions/` unless the user names another, and take the one with the same goal, or a new short kebab-case name that is not taken. If the one with this goal has ended, ask whether to open it again or to start a new one, unless the user said so. If the platform cannot write files, or the user wants no file, save nothing, say so, and go to step 6. Done when you have the Mission's full path.
3. For a worktree, settle the branch. If the Mission has a worktree for this work, give its branch as `branch:` in step 4, where the script checks it and takes it. The worktree of a version of a design is for that version alone. Other work gets a new one. Otherwise make one without asking, and choose:
   - If the request names a branch, or the Mission has recorded one for this work, use that branch. If the repo's main checkout has it checked out, make a new branch from its tip.
   - For a version of a design, make a new branch with the name of the version, such as `late-orders-b`.
   - Otherwise make a new branch, named after the goal, from the start that the request names.

   Done when the branch and its start are settled.
4. Open the Mission, make the worktree and save a new result in one step with [mission.ts](scripts/mission.ts). For a file that exists, a Ticket, an Artifact, or the text of a source or its report, go to step 5. Leave the folder out of the path: the script finds it. First redact secrets, then run it with the lines that apply:

   ```
   bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/mission.ts" "<full path of the Mission>/<file>.md" <<'END-OF-RESULT'
   goal: <one sentence, for a new Mission>
   repo: <full path of the repo or working folder>
   new-branch: <the branch to make>
   from: <where it starts>
   status: <open or done, for the result>
   next: <where the whole work goes on>
   waits-for: you
   log: <what was found, decided or tried>
   phase: <Dream, Explore, Plan or Build>

   <the result in full, without opening lines>
   END-OF-RESULT
   ```

   Write `waits-for: you` only when that next step is the user's, and `phase:` for a status line. For a branch that exists, write `branch:` instead of the two lines for a new one. Without a result, the file is `mission.md`, with no `status:` and no text. Keep the quotes around `END-OF-RESULT`, and use another word if the result holds it. After `refused:`, change the request if that settles it. Otherwise ask the user. If a sandbox stops it, ask to run it outside. If it fails or cannot run, such as without Bun, say so and do what is missing as [the single steps](references/by-hand.md) say. To an earlier "no" to a worktree in the log, add "Superseded on <YYYY-MM-DD>: <why>" in that same entry. Done when each thing is there.
5. Do the rest by hand, in the form of [the workflow file reference](references/workflow-files.md), which you read now. If the file exists, read it, and edit in what is new, with its date. Make no new copy. The note of a file in `artifacts/` has the form in [the artifact reference](references/artifacts.md). If the Mission has no `mission.md`, open it with the script first. Then run the script without a result, which sets the opening lines of the file and of `mission.md`: with the path of the file, `status:`, `next:`, `log:` and, if it applies, `waits-for:`. For a Ticket or an Artifact, the path is `mission.md`, without `status:`. The text of a source and its report need no run. A finish line, a check that passes and an entry for "Later" are edits in `mission.md`. When "Repos" lacks the repo that this session works in, by its path or its current branch, ask `lucid:git` for both and add a line. Do the same for a worktree made or removed. Then redact secrets and personal data in what you wrote. Done when a newcomer could go on from the files alone, each earlier entry stands as it was, and nothing is left to redact.
6. Give back the file's path and its `status`, and for a worktree its full path and its branch, with what the script says that it lacks or that stays in the checkout, and any status line word for word. The skill that made the result also gives it in its reply. Done when the path is given.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Leave every earlier entry as it is: none is gone or reworded.
- Saving a result makes no worktree and asks nothing about one.
- Follow [the secrets rule](references/secrets.md) for everything in the result's file and in `mission.md`.
- End no Mission unless the user says so.

## Definition of done

One Workflow File that holds the result in full, in the reference's form, and a `mission.md` whose `next` says where the whole work goes on; or the worktree; or the new `status` or goal of the Mission, with the reason; or nothing saved, with the reason. Stop when the path and its `status`, or that reason, are given.
