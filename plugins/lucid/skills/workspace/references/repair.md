# Repair a mission.md

For a `mission.md` that is empty, cut, or lacks a line or a part of its form. Nothing in it or beside it may get lost.

1. Tell the user what is damaged and what can still be read, and ask whether to repair it. Without a yes, change nothing.
2. Copy the file as it is to `scratch/mission-damaged-<YYYY-MM-DD>.md` in the Mission, under a name that is not taken.
3. Write `mission.md` in the form of [the workflow file reference](workflow-files.md). Keep each line that can be read, word for word. Take what is missing only from the other files of the Mission:
   - The goal: from the heading, else from the `Goal:` line of an expedition log, the picked goal of a dream or a handoff. If none has it, ask the user.
   - `next`: from the open tickets or the newest open file. `status` is `open`, unless the log says that the Mission ended.
   - `layout: 2`: when `research/`, `planning/`, `building/` or `worktrees/` holds a file, or nothing else is there. A flat Mission has no such line.
   - "Repos": one line for each checkout in the Mission, with the repo and the branch that [git](../../git/SKILL.md) gives.
4. Add to the log: `- <YYYY-MM-DD>: Repaired this file, the damaged one is scratch/<name>. Not found again: <such as earlier sessions, or nothing>`.
5. Run the script as in the last step of the skill. It says what the file still lacks.
