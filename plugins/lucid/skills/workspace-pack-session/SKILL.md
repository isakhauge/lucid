---
name: workspace-pack-session
description: Packs a session into one file. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one handoff file that lets a new session or person go on with the work
  version: 0.1.0
  status: active
  requires: lucid:git
---
Input: the session so far, and optionally who goes on with it and what they will do.

1. Check the input. If the user wants files deleted, or if the same repo on this computer is where the work goes on and its Workflow Files already say everything, say so and stop: a later session resumes from those. Done when something has to travel: to another tool, folder, computer or person, or to a side task.
2. Find out what comes next: the goal of the next session, and whether its reader can open this repo and this computer's files. Take it from the request, and ask only if a wrong guess would make the file useless. Done when both are known.
3. Collect the state: the goal, what is done, what is decided and why, what was tried and failed, what is open, and the exact next step. Read [the workflow file reference](references/workflow-files.md) to find the saved files of this work. Done when a newcomer would need to ask nothing about these six.
4. Link what the reader can open, such as commits, ADRs, issues and files in the repo, and do not repeat it. Copy in the parts that they cannot open: `.lucid/` is ignored by git and stays on this computer, and uncommitted changes do too. Ask `lucid:git` for the uncommitted changes, name them, and say that they must be committed or sent along. Done when every link works for the reader.
5. Remove every password, key, token and piece of personal data, and write `<REDACTED>` in its place. The same holds for your reply: name a secret by what it opens, such as "the staging key", and never by its value, also when you warn about it. Done when a search of the file and of the reply finds none.
6. Write the file in full sentences: the goal, the state, the decisions with their reasons, the dead ends, the open questions, the next step, the links, and the skills that help with what comes next. Save it outside the project, in the system's temporary folder (`$TMPDIR`, otherwise `/tmp`, or `%TEMP%` on Windows), as `handoff-<topic>.md`, or where the user says. Done when the file exists.
7. If you removed a secret, say only what it opens and that it was left out, as in "I left out the staging key; replace it if it was shared". Do not quote it, not even in part. Then report the full path, how to start the next session from it, and that the system may empty its temporary folder. Send it nowhere. Done when the report is given.
