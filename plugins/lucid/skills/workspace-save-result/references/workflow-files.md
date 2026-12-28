<!-- generated-from: shared/references/workflow-files.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Workflow files

A result that feeds a later step is saved as a Workflow File in a Mission, so that a later skill or session can go on from it. Permanent files, such as ADRs and the Glossary, never go here.

## Where

`~/.lucid/missions/<goal>/<folder>/<file>`. Write the full path: `echo ~` prints the home folder. If the user names another home for Missions, in the request or in instructions such as `CLAUDE.md`, use that one instead of `~/.lucid/missions/`. A relative one starts at the working folder.

`<goal>` is a short kebab-case name, such as `offline-sync`. All steps toward one goal share one Mission, also when they touch several repos. Never use the name of a Mission with another goal: add a word that tells the two apart. No name of a folder below, such as `research`, is a name for a Mission.

Earlier versions saved in `.lucid/<workflow>/` of the project. Do not look there.

| Result | Folder | File |
|---|---|---|
| the goal, its repos and what happened so far | none | `mission.md` |
| research findings | `research/` | `research-<topic>.md` |
| a field's map, picks and findings | `research/` | `research-<topic>-map.md`, `research-<topic>-picks.md`, `research-<topic>-findings.md` |
| the text of a source, and the report on it | `research/` | `sources/<source>.md`, `reports/<source>.md` |
| the log of an expedition | `research/` | `expedition-<topic>.md` |
| a code map | `research/` | `code-<area>.md` |
| a diagnosis | `research/` | `diagnosis-<symptom>.md` |
| a concept list | `research/` | `concepts-<domain>.md` |
| a questionnaire for another person | `research/` | `questionnaire-<topic>.md` |
| an explanation of a concept | `research/` | `explanation-<concept>.md` |
| facts from the history of a repo | `research/` | `history-<topic>.md` |
| a plan summary | `planning/` | `plan.md` |
| a decision map | `planning/` | `map.md` |
| the map's decision tickets | `planning/` | `decisions/<NN>-<slug>.md` |
| the goal that a dream ended in, with the rejected goals and the conditions | `planning/` | `dream-<topic>.md` |
| a critique of an idea | `planning/` | `critique-<topic>.md` |
| the likely causes of failure of a plan | `planning/` | `premortem-<topic>.md` |
| a problem broken down into its parts | `planning/` | `problem-<topic>.md` |
| options compared for a decision | `planning/` | `options-<topic>.md` |
| candidate names for a concept | `planning/` | `names-<concept>.md` |
| a review of changes | `building/` | `review-<branch>.md` |
| a survey of the architecture | `building/` | `architecture-<area>.md` |
| a check report on a skill | `building/` | `check-<skill>.md` |
| build tickets | `building/` | `tickets/<NN>-<slug>.md` |
| a version to look at or try, and its note | `artifacts/` | `<idea>-<letter>.html`, `<idea>-<letter>.md` |
| a handoff of this goal, in a form of its own | `handoffs/` | `<date>-<time>-<topic>.md` |
| a worktree of a repo, where Lucid edits it | `worktrees/` | `<repo>/`, or `<repo>-<branch>/` when that name is taken, with `-` for each `/` |
| scripts, logs and raw output that only the work itself needs | `scratch/` | any name |

## The two layouts

A new Mission has the line `layout: 2` in `mission.md`, below `next`, and uses the folders of the table. `mission.md` is its only loose file. Make a folder only when something goes into it.

A Mission without that line is an older, flat one. It has no `research/`, `planning/`, `building/` or `worktrees/`: what the table puts in them lies directly in the Mission, such as `plan.md`, `tickets/01-invite.md` and `<repo>/`. Its worktree takes the longer name when the short one is a folder of the table. An old `prototype-<question>.md` holds a prototype's question and verdict. A folder without `mission.md` is flat when a checkout, a ticket folder or a loose file lies directly in it.

A Mission keeps its layout for good. Go on in the one it has, move nothing, and never add or remove the line `layout: 2` in a Mission that is there already.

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

## Sessions

- <YYYY-MM-DD>: <the ID of a session that worked on it>

## Log

- <YYYY-MM-DD>: <what was found, decided or tried, with the file that holds it>
```

A folder that holds only worktrees, in `worktrees/` or directly in it, has no `mission.md`: a request for just a worktree made it. Only a script writes "Sessions", and a Mission can lack that part. A repo gets one line for each branch that the work uses. Without a repo, name the working folder. When a worktree is removed, add "Removed on <YYYY-MM-DD>" to its line.

## Changing a file

Replace only the opening lines. Everything below them is a record:

- Add what is new as an entry with its date. Keep its conditions and numbers exact.
- When an entry no longer holds, keep its text, and add "Superseded on <YYYY-MM-DD>: <what holds now>" to it. Do the same with an open question that is answered.
- Start an entry on something that did not work with "Failed:", and say what was tried and what happened.
