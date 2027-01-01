---
name: building-prototype-design
description: Prototypes a design. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: one or more versions to look at or try for one design question, with the verdict, or the answer of a trial
  version: 0.6.0
  status: active
  requires: lucid:git lucid:workspace lucid:tracking
---
## North star

The user has looked at or tried something real, and can now decide the one question they could not settle by talking.

## Principles

- The answer is the product, and a version is only the way to it. Whatever does not help the user judge is not worth building.
- Versions are cheap and stand side by side. A new idea never costs the user an earlier one.

## Moves

Input: a design question that needs something to look at or to try, a wish for another version of one, a version in code to start or stop, or a verdict on one. Check it first. If reading, a comparison or a conversation can answer it, or if the user wants the real feature, say so and stop: the Front Door routes the request.

Take the moves in this order. For another version, go on with **Add another way**, to start or stop one with **Run a version in code**, and for a verdict with **Keep the verdict**.

- **Frame the question**: Delegate to `lucid:workspace` to resume the question's Mission if one is saved, and read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Write the question in one sentence, as what the user will be able to decide.
- **Choose the form**: Choose the form by the question:
  - "What should it look like?": a mockup, one HTML page that copies the look of the project. Read the page where the result would live and its styles first, and take its colors, type, spacing and words from there.
  - "Does this logic hold up?", about states, rules or data: a demo, one HTML page that shows the whole state in the project's words, has one button for each action, and has a few guided cases: the normal one, an awkward one, and one that should be refused. Keep the logic in pure functions apart from the page, so that it can move to the real code.
  - A version in code, only when a copy of the look cannot answer the question, such as how the real component behaves. Say why a page is not enough.
  - "Can this work at all?", a technical question that only a run can answer, such as how fast a real database is: a trial, as [how to run a prototype](references/running.md) says. Then **Report**.
- **Choose how many**: Make one version, or two for a user who cannot decide or wants a choice. Leave more to their request. Versions of one question differ in structure, not only in color.
- **Make a page**: Read [the artifact reference](references/artifacts.md). Have `lucid:workspace` save the note, which opens the Mission if there is none, with the commit from `lucid:git` in its `source`. Then write the page beside the note. It makes no worktree and installs nothing. The page holds its own styles, scripts and pictures, asks nothing of the internet, and shows made-up data, which the `source` line names. It works in a full window and in a frame about 600 pixels wide, because the gallery shows two versions side by side.
- **Make a version in code**: Settle the checkout as [the worktree reference](references/worktrees.md) says, but give each version a new worktree and a branch of its own, as the same reference says under "Two versions". Build it there, and make it start with one command. Save its note as the artifact reference says. Commit it on its branch through `lucid:git`, before it runs and after each change of yours. Never offer to merge a prototype, whatever the worktree reference says at its end.
- **Run a version in code**: Read that reference, and start and stop it, and install its packages, only as it says, with [run.ts](scripts/run.ts) at `${CLAUDE_SKILL_DIR}/scripts/run.ts`. When the script prints a question, ask the user that one. When it cannot start the version, say why, and start nothing yourself.
- **Show it**: Have `lucid:workspace` show the Artifacts of the Mission. Give the user the path of the gallery, the question, what to try first, and what the gallery says that a page can reach. Say that a mockup copies the look, so small details can differ from the real components. For a version in code, give its full path, the command that starts it, its address if it runs, and the label that the script printed, word for word. If the verdict comes later, stop here with the question open.
- **Add another way**: When the user wants to see it another way, make a new version beside the others, with the next free letter and the same `question` line, and leave the others as they are. First ask `lucid:git` whether the files in the `source` of the earlier versions changed since their commit. If they did, mark those versions as outdated, tell the user, and make the new one from the files as they stand. A change that the user wants to one version goes into that one. Then show it again.
- **Keep the verdict**: Have `lucid:workspace` write the verdict and the user's reason to the notes, as the artifact reference says, and show the gallery again. An older prototype can have its verdict in `prototype-<question>.md` instead: go on in that file.
- **Report**: If a decision ticket asked the question, have `lucid:tracking` write the verdict or the answer under its "Result". Report it with its reason, or that the question is open, where the versions are, and which part, such as the pure functions, is worth moving to the real code.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Mark each version as a mockup or a prototype, in its title and at the top.
- Use made-up data, never a data store of the user. Outside a trial, keep state in memory and add no dependency.
- Never run a prototype's code yourself, copy a `.env` file for it, or say that it is safe.
- Leave out tests, and handle only the errors that would stop it from running.
- Run it or open it once before you give it to the user, and look at a page at both widths if you can.
- Leave the user's checkout as it is, unless they asked for edits there.
- Delete no version and no branch, unless the user asks for that one.

## Definition of done

One or more versions to look at or try for one design question, with the verdict and its reason in the notes, or the question recorded as open, or a trial's saved answer, and no prototype code on the main line. Stop when the report is given.
