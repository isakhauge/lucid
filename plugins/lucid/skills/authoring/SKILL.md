---
name: authoring
description: Skill foundry that takes skills from idea to retirement. Use when asked to scope, check, edit, improve, tighten, split, merge or retire a skill, also by path, to write its body from a Skill Brief, to fix lint warnings or check findings, or when skills overlap or go unused.
argument-hint: "[what you want to do with a skill]"
metadata:
  task-type: judgment
  deliverable: the result of the authoring skill that fits the request, and the next step
  version: 0.4.1
  status: active
  requires: lucid:authoring-scope-skill lucid:authoring-draft-skill lucid:authoring-check-skill lucid:authoring-refine-skill lucid:authoring-reshape-skills lucid:authoring-retire-skill
---
## North star

The user gets the one lifecycle step their request calls for, from the authoring skill that owns it, complete, and knows which step comes next.

## Moves

Input: a request about a skill's lifecycle: a new idea, a Skill Brief, a skill to judge, fix, split, merge or retire. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a new idea, or an accepted Skill Suggestion (a Gap) | `lucid:authoring-scope-skill` | a Skill Brief, with its trigger and quality evals | draft the skill's body |
| a Skill Brief (`status: scoped`) that is ready for its body | `lucid:authoring-draft-skill` | the full skill folder, with no lint errors | check the skill |
| a question whether a skill is good | `lucid:authoring-check-skill` | a check report: the Linter findings, the Verdict and the fix order | refine the skill from the report |
| a check report, an Improvement Proposal or feedback on a skill, or an imported skill (`status: migrating`) | `lucid:authoring-refine-skill` | a revised skill whose Verdict does not regress, or the reason to leave it as it is | check the skill again, if it changed |
| overlap or bloat: a split or merge trigger | `lucid:authoring-reshape-skills` | a new skill set, with the old skills deprecated | check each new skill |
| a skill that is no longer needed | `lucid:authoring-retire-skill` | a deprecated skill with a redirect to its successor, or `successor: none` | check the successor, if there is one |

1. Match the request to one row. If two rows fit, ask the user which result they want, in the words of the two rows. If no row fits, say that this Skill Domain works on the skill lifecycle and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If a part is missing, say which. Done when the user has the result.
4. Name the next step from the row, as a request the user can make, such as `/lucid:authoring check <name>`. Done when the reply ends with the next step, or says that the row has none.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the authoring skill that does the work, composes its result, and names the next step of the lifecycle. It does no authoring itself.
- One request runs one step. Leave the next step to the user's next request.

## Definition of done

The user holds the result of the authoring skill that fits the request, in the shape its row expects back, with any missing part named, and the reply ends with the row's next step as a request they can make. Stop when the result is given or the request is declined.

## Boundaries

- Mapping or listing the skills a plugin holds is not authoring: it changes no skill.
- Doing the job that a skill was written for, such as writing release notes, is not authoring either: that is the work of the skill's own Skill Domain.
- Decline either as in Match: this Front Door Delegates only to its own rows.
