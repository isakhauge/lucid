---
name: authoring
description: Skill foundry, from idea to retirement. Use when asked to scope, check, edit, improve, tighten, split, merge or retire a skill, also by path, to write its body from a Skill Brief, to fix lint warnings or check findings, or when skills overlap or go unused, or a skill of this plugin made a mistake.
argument-hint: "[what you want to do with a skill]"
metadata:
  task-type: judgment
  deliverable: the result of the authoring skill that fits the request, and the next step
  version: 0.6.0
  status: active
  requires: lucid:authoring-scope-skill lucid:authoring-draft-skill lucid:authoring-check-skill lucid:authoring-refine-skill lucid:authoring-reshape-skills lucid:authoring-retire-skill
---
## North star

The user gets the one lifecycle step their request calls for, complete, and knows which step comes next.

## Moves

Input: a request about a new idea, a Skill Brief, a skill or the notes of mistakes. Otherwise no row fits.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a new idea, or an accepted Skill Suggestion (a Gap) | `lucid:authoring-scope-skill` | a Skill Brief, with its trigger and quality evals | draft the skill's body |
| a Skill Brief (`status: scoped`) that is ready for its body | `lucid:authoring-draft-skill` | the full skill folder, with no lint errors | check the skill |
| a question whether a skill is good | `lucid:authoring-check-skill` | a check report: the Linter findings, the Verdict and the fix order | refine the skill from the report |
| a check report, an Improvement Proposal, feedback or a complaint about a skill, the notes of mistakes (show, change, delete), or an imported skill (`status: migrating`) | `lucid:authoring-refine-skill` | a revised skill whose Verdict does not regress, the reason to leave it as it is, or the notes | check the skill again, if it changed |
| overlap or bloat: a split or merge trigger, or a full Front Door | `lucid:authoring-reshape-skills` | a new skill set, with the old skills deprecated | check each new skill |
| a skill that is no longer needed | `lucid:authoring-retire-skill` | a deprecated skill with a redirect to its successor, or `successor: none` | check the successor, if there is one |

1. Match the request to one row. If two rows fit, ask the user which result they want, in the rows' words. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row is chosen, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check the result against what the row expects, and give it to the user. If the skill stopped because the request fits another row, go back to step 1 with it. If a part is missing, say which. Done when the user has the result.
4. Name the next step from the row, as a request the user can make, such as `/lucid:authoring check <name>`. Done when the reply ends with the next step, or says that the row has none.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. One request runs one step.

## Definition of done

The user holds the row's result and next step, or the request is settled. Stop then.

## Boundaries

- Mapping or listing skills, or doing the job that a skill was written for, such as writing release notes, is not authoring: no row fits.
