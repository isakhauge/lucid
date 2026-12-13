---
name: authoring
description: Routes skill-authoring work to the authoring skill that does it. Use when starting a new skill, when a skill needs a check or a fix, or when skills overlap or are no longer needed.
disable-model-invocation: true
argument-hint: "[what you want to do with a skill]"
metadata:
  domain: authoring
  task-type: judgment
  deliverable: routing only
  version: 0.1.0
  status: active
  requires: isakhauge-skills:authoring-scope-skill isakhauge-skills:authoring-draft-skill isakhauge-skills:authoring-check-skill isakhauge-skills:authoring-refine-skill isakhauge-skills:authoring-reshape-skills isakhauge-skills:authoring-retire-skill isakhauge-skills:authoring-explore-skills
---
This Front Door routes only. Match the user's situation to one row, name that skill with its slash command and the input it needs, and stop. The named skill does the work.

| Situation | Skill |
|---|---|
| a new idea, or an accepted Skill Suggestion (a Gap) | `/isakhauge-skills:authoring-scope-skill` |
| a Skill Brief (`status: scoped`) | `/isakhauge-skills:authoring-draft-skill` |
| "is it good?" | `/isakhauge-skills:authoring-check-skill` |
| a check report, an Improvement Proposal or feedback | `/isakhauge-skills:authoring-refine-skill` |
| overlap or bloat (a split or merge trigger) | `/isakhauge-skills:authoring-reshape-skills` |
| a skill that is no longer needed | `/isakhauge-skills:authoring-retire-skill` |
| "show me the skills", or how they link | `/isakhauge-skills:authoring-explore-skills` |

If two rows fit, name both and ask which one the user means. If no row fits, say that the authoring Domain does not cover the request.
