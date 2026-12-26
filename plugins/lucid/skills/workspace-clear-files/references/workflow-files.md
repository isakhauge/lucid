<!-- generated-from: shared/references/workflow-files.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Workflow files

A result that feeds a later step is saved as a Workflow File in a Mission, so that a later skill or session can go on from it. Permanent files, such as ADRs and the Glossary, never go here.

## Where

`~/.lucid/missions/<goal>/<file>`. Write the full path: `echo ~` prints the home folder. If the user names another home for Missions, in the request or in instructions such as `CLAUDE.md`, use that one instead of `~/.lucid/missions/`. A relative one starts at the working folder.

`<goal>` is a short kebab-case name, such as `offline-sync`. All steps toward one goal share one Mission, also when they touch several repos. Never use the name of a Mission with another goal: add a word that tells the two apart.

Earlier versions saved in `.lucid/<workflow>/` of the project. Do not look there.

| Result | File |
|---|---|
| the goal, its repos and what happened so far | `mission.md` |
| a plan summary | `plan.md` |
| research findings | `research-<topic>.md` |
| a field's map, picks and findings | `research-<topic>-map.md`, `research-<topic>-picks.md`, `research-<topic>-findings.md` |
| the text of a source, and the report on it | `sources/<source>.md`, `reports/<source>.md` |
| the log of an expedition | `expedition-<topic>.md` |
| the goal that a dream ended in, with the rejected goals and the conditions | `dream-<topic>.md` |
| a code map | `code-<area>.md` |
| a diagnosis | `diagnosis-<symptom>.md` |
| a concept list | `concepts-<domain>.md` |
| a questionnaire for another person | `questionnaire-<topic>.md` |
| a decision map | `map.md` |
| the map's decision tickets | `decisions/<NN>-<slug>.md` |
| build tickets | `tickets/<NN>-<slug>.md` |
| a prototype's question and verdict, from before Lucid 0.10 | `prototype-<question>.md` |
| a version to look at or try, and its note | `artifacts/<idea>-<letter>.html`, `artifacts/<idea>-<letter>.md` |
| a review of changes | `review-<branch>.md` |
| a survey of the architecture | `architecture-<area>.md` |
| scripts, logs and raw output that only the work itself needs | `scratch/<file>` |
| a worktree of a repo, where Lucid edits it | `<repo>/`, or `<repo>-<branch>/` when that name is taken or stands in this table, with `-` for each `/` |

## Form

Each file outside `scratch/` opens with these lines, then holds the result in full:

```markdown
---
status: open
updated: <YYYY-MM-DD>
next: <the next step, in one line>
---
```

`status` is `done` when the result is complete. In `mission.md`, that is when the goal is reached. A Mission whose goal the user gave up has `status: dropped` and `next: none` there, and its last log entry says why: `- <YYYY-MM-DD>: Dropped, because <the user's reason>`. Its other files stay as they are. When the user takes it up again, set `status: open` and a new `next`, and add `- <YYYY-MM-DD>: Open again, because <the user's reason>`.

While the Mission has open tickets, the `next` of `mission.md` is "take the next ready ticket, or check the goal when none is open". It names no ticket, because closing one does not change this file. `mission.md` goes on like this:

```markdown
# <the goal, in one sentence>

## Repos

- <full path of the repo's main checkout>, branch `<branch>`
- <full path of the repo's main checkout>, branch `<branch>`, worktree <full path of the worktree>

## Log

- <YYYY-MM-DD>: <what was found, decided or tried, with the file that holds it>
```

A folder that holds only worktrees has no `mission.md`: a request for just a worktree made it. A repo gets one line for each branch that the work uses. Without a repo, name the working folder. When a worktree is removed, add "Removed on <YYYY-MM-DD>" to its line.

## Changing a file

Replace only the opening lines. Everything below them is a record:

- Add what is new as an entry with its date. Keep its conditions and numbers exact.
- When an entry no longer holds, keep its text, and add "Superseded on <YYYY-MM-DD>: <what holds now>" to it. Do the same with an open question that is answered.
- Start an entry on something that did not work with "Failed:", and say what was tried and what happened.
