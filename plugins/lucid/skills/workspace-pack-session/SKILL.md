---
name: workspace-pack-session
description: Packs a session into one file. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one handoff file that lets a new session or person go on with the work
  version: 0.2.0
  status: active
  requires: lucid:git lucid:workspace-resume-work
---
## North star

A reader with none of this session's context can take the exact next step from one file, without asking anything.

## Moves

Input: the session so far, and optionally who goes on with it and what they will do.

1. Check the input. If the user wants files deleted, or if the work goes on in Claude Code on this computer and its Mission already says everything, say so and stop: a later session resumes from those. Done when something has to travel: to another tool, folder, computer or person, or to a side task.
2. Find out what comes next: the goal of the next session, and whether its reader can open this repo and this computer's files. Take it from the request, and ask only if a wrong guess would make the file useless. Done when both are known.
3. Collect the state: the goal, what is done, what is decided and why, what was tried and failed, what is open, and the exact next step. Write a dead end as the command or the value that failed, with what happened. Find the saved files of this work with `lucid:workspace-resume-work`. Done when a newcomer would need to ask nothing about these six.
4. Collect the evidence from git, from files and from command output, not from memory:
   - _The changed files._ Ask `lucid:git` for the commits of this work and for the uncommitted changes, new files included. Without a git repo, list the files that this session wrote.
   - _The last check_, such as a test, a build or a lint. Give its command word for word, the folder it ran in, its result with only the lines of output that show it, and whether it ran after the last edit. If the code changed since, say that the result is out of date. If no check ran, say so. Leave out a line of output that holds a secret.
   - _What is risky or urgent now_, such as a deadline, a job that is running or a change that is half done. For each, write "if this happens, do that".
   - _The raw log_ of the check or of the session. If the reader works on this computer, give the full path of the original, from the root, and make no copy. If it holds a secret, say so without the value.

   Done when each of the four has its facts, or the words that there are none.
5. Link what the reader can open, such as commits, ADRs, issues and files in the repo, and do not repeat it. Copy in the parts that they cannot open: the Mission stays on this computer, and uncommitted changes do too. Say that those changes must be committed or sent along. Done when every link works for the reader.
6. Remove every secret and all personal data. If a log goes to a reader elsewhere, send a cleaned copy, and leave the original as it is. Done when a search of the file, of each such copy and of the reply finds none.
7. Write the file in full sentences: the goal, the state, the changed files, the last check, the risks, the decisions with their reasons, the dead ends, the open questions, the next step, the links, and the skills that help with what comes next. Give each secret of this session one sentence, by what it opens and the file that holds it, as in "`deploy.js` prints the staging token, which is left out here; replace it if it was shared". Save it outside the project, in the system's temporary folder (`$TMPDIR`, otherwise `/tmp`, or `%TEMP%` on Windows), as `handoff-<topic>.md`, or where the user says. Done when the file exists.
8. Reply with these parts only:
   - the full path of the file, and how to start the next session from it;
   - that the system may empty its temporary folder;
   - the file's sentence about each secret, copied word for word;
   - the file's text, if the user asked for it.

   Anything else that you want to tell the user, such as a finding or a warning, goes into the file. Done when the reply holds these parts.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Take the evidence from git, from files and from command output, not from memory.
- Remove every secret and all personal data, as [the secrets rule](references/secrets.md) says. It holds for your reply too, and for output that you quote. A value that the user wrote in the request is still a secret.
- Save the file outside the project, as `handoff-<topic>.md`, or where the user says.
- Send the file nowhere.

## Definition of done

One handoff file in full sentences that lets a new session or person go on with the work, and a reply with only the parts that step 8 lists. Stop when the reply is given.
