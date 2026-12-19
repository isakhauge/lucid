---
name: authoring
description: Runs the skill lifecycle. Use when asked to map how skills link, or to scope, check, edit, improve, tighten, split, merge or retire a skill, to write a skill's body from its Skill Brief, to fix check findings, or when skills overlap or go unused.
argument-hint: "[what you want to do with a skill]"
metadata:
  task-type: judgment
  deliverable: the result of the authoring skill that fits the request, and the next step
  version: 0.3.0
  status: active
  requires: lucid:authoring-scope-skill lucid:authoring-draft-skill lucid:authoring-check-skill lucid:authoring-refine-skill lucid:authoring-reshape-skills lucid:authoring-retire-skill lucid:authoring-map-skills
---
This Front Door routes each request to the authoring skill that does the work, composes its result, and names the next step of the lifecycle. It does no authoring itself, and it runs one step per request.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a new idea, or an accepted Skill Suggestion (a Gap) | `lucid:authoring-scope-skill` | a Skill Brief, with its trigger and quality evals | draft the skill's body |
| a Skill Brief (`status: scoped`) that is ready for its body | `lucid:authoring-draft-skill` | the full skill folder, with no lint errors | check the skill |
| a question whether a skill is good | `lucid:authoring-check-skill` | a check report: the Linter findings, the Verdict and the fix order | refine the skill from the report |
| a check report, an Improvement Proposal or feedback on a skill, or an imported skill (`status: migrating`) | `lucid:authoring-refine-skill` | a revised skill whose Verdict does not regress | check the skill again |
| overlap or bloat: a split or merge trigger | `lucid:authoring-reshape-skills` | a new skill set, with the old skills deprecated | check each new skill |
| a skill that is no longer needed | `lucid:authoring-retire-skill` | a deprecated skill with a redirect to its successor, or `successor: none` | check the successor, if there is one |
| Lucid's own skills to browse, or to see how they connect | `lucid:authoring-map-skills` | the URL of a local page that maps them, with no skill changed | none |

1. Match the request to one row. If two rows fit, ask the user which result they want, in the words of the two rows. If no row fits, say that this Skill Domain works on Lucid's own skills and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If a part is missing, say which. Done when the user has the result.
4. Name the next step from the row, as a request the user can make, such as `/lucid:authoring check <name>`. Leave it to the user's next request: one request runs one step. Done when the reply ends with the next step, or says that the row has none.
