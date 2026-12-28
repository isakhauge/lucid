<!-- generated-from: shared/references/artifacts.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Artifacts

An Artifact is one version of an answer to a question that needs something to look at or to try, such as a mockup of a screen. It lives in the Mission of its question and changes nothing in the user's project.

## Where

In `artifacts/` of the Mission, `~/.lucid/missions/<goal>/` unless the user names another home:

- `artifacts/<idea>-<letter>.html`: the page. It opens with a double click, and holds its own styles, scripts and pictures.
- `artifacts/<idea>-<letter>.md`: its note, a Workflow File. The two names are equal but for the ending.
- `artifacts/index.html`: the gallery. A script writes it from the notes, so never write or edit it.

`<idea>` is a short kebab-case name for the question, such as `late-orders`. The first version is `a`, and the next one takes the next free letter. Never use a letter again.

A version that runs the project's own code has a note and no page. Its text names the worktree, the branch, the commit and the command that starts it.

## The note

```markdown
---
status: open
updated: <YYYY-MM-DD>
next: <the next step, in one line, such as "the user picks a version">
question: <what the user can decide with it, as one question>
verdict: none
source: <full path of the repo> at <short commit>, from <the files it was made from>, with <the made-up data in it>
---
# <what sets this version apart, in a few words>

<What it does, in one or two sentences.>
```

- `question`: versions with the same question belong together. Copy the line exactly.
- `verdict`: `none`, `chosen`, `rejected` or `outdated`. Only the user chooses or rejects.
- `source`: an Artifact shows the project as it was at that commit. Without a repo, say what it was made from. If those files had uncommitted changes, add "with uncommitted changes".
- `reach`: what the version can reach, as a script of Lucid found it. Only that script writes the line. A folder `.<idea>-<letter>.run/` beside the note is what the script needs to stop a version in code: leave it as it is.

## Changing one

- A new idea is a new version beside the others. Change a version itself only when the user asks for a change to that one.
- When the user gives a verdict, set `verdict`, `status: done`, `updated` and `next`, and add one line at the end of the text: `- <YYYY-MM-DD>: Chosen, because <the user's reason>`, or `- <YYYY-MM-DD>: Rejected, because <the user's reason>`. Without a reason, the line ends after the first word.
- When they choose one, the other versions of that question that are open or chosen are rejected too. The reason is why the chosen one won, so their line names it: `- <YYYY-MM-DD>: Rejected: <letter of the chosen one, such as A> was chosen, because <the user's reason>`. One that the user gave a reason against gets that reason instead, in the line above. This changes notes only: a version in code keeps its worktree until the user sets that version aside by name. To the user, say "set aside" for `rejected`.
- When a version in code is set aside by name, add where its work is: `- <YYYY-MM-DD>: Branch <branch> at <short commit>, worktree removed`, or `worktree kept, because <what stopped it>`.
- When the files in `source` changed after that commit, the version is `outdated`. Add `- <YYYY-MM-DD>: Outdated, because <what changed>`.
- Delete no version. A rejected one stays, and is open again when the user wants it back: set `verdict: none` and `status: open`, and add `- <YYYY-MM-DD>: Opened again, because <the reason>`.
