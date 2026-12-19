<!-- generated-from: shared/references/workflow-files.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Workflow files

A result that feeds a later step is saved as a Workflow File, so that a later skill or session can go on from it. Workflow Files are temporary: permanent files, such as ADRs and the Glossary, never go here.

## Where

`.lucid/<workflow>/<file>` in the state root: the one folder that all worktrees of a repo share, or the working folder when there is no repo. Delegate to `lucid:git` for its full path. Ask once in a session, and use that path from then on.

`<workflow>` is a short kebab-case name for the goal, such as `offline-sync`. All steps toward one goal share one folder.

| Result | File |
|---|---|
| a plan summary | `plan.md` |
| research findings | `research-<topic>.md` |
| a field's map, picks and findings | `research-<topic>-map.md`, `research-<topic>-picks.md`, `research-<topic>-findings.md` |
| a code map | `code-<area>.md` |
| a diagnosis | `diagnosis-<symptom>.md` |
| a concept list | `concepts-<domain>.md` |
| a questionnaire for another person | `questionnaire-<topic>.md` |
| a decision map | `map.md` |
| the map's decision tickets | `decisions/<NN>-<slug>.md` |
| build tickets | `tickets/<NN>-<slug>.md` |
| a prototype's question and verdict | `prototype-<question>.md` |
| a review of changes | `review-<branch>.md` |
| a survey of the architecture | `architecture-<area>.md` |

## Form

Each file opens with these lines, then holds the result in full:

```markdown
---
status: open
updated: <YYYY-MM-DD>
next: <the next step, in one line>
---
```

`status` is `done` when the result is complete.
