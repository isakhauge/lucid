---
name: authoring-scope-skill
description: Scopes a new skill into a Skill Brief with trigger and quality evals, before any body exists.
disable-model-invocation: true
argument-hint: "[idea or Gap]"
metadata:
  domain: authoring
  task-type: mixed
  deliverable: a Skill Brief, plus evals/trigger and evals/quality cases
  version: 0.2.0
  status: active
  requires: isakhauge-skills:authoring-draft-skill
---
This skill works in the isakhauge/skills repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: a new idea, or an accepted Skill Suggestion that names a Gap in `taxonomy.yaml`.

1. Classify the input. If it names a skill folder that already has `metadata.status: scoped`, it is a Skill Brief: tell the user to run `/isakhauge-skills:authoring-draft-skill` and stop. If it asks to judge, improve, split, merge or retire a skill that exists, name the sibling that does it (`authoring-check-skill`, `authoring-refine-skill`, `authoring-reshape-skills` or `authoring-retire-skill`) and stop. Done when the input is a new idea or a Gap.
2. Place it. Read `taxonomy.yaml` and pick one Domain by the boundary rule: knowledge goes in `inquiry`, decisions in `planning`, insight in `thinking`, words and their meaning in `language`, and skills about skills in `authoring`. Done when one Domain and one capability are chosen.
3. Name it `<domain>-<verb>-<object>`. Take the verb from the closed list in `taxonomy.yaml`, and take the object from the Glossary when a term fits. Done when the name passes `NAME-001` to `NAME-004`; fetch a rule's text with the Harness MCP tool `standard_rule`.
4. Run the collision check. Read the description of every skill in the Domain, and list the trigger terms the new skill shares with each. Done when each overlap has a "Not for …, see <sibling>" clause planned, or you stop and propose `authoring-reshape-skills` to the user.
5. Check for Prior Art. If the capability in `taxonomy.yaml` has `prior-art`, write one paragraph for the user on what the own skill does better. Done when the paragraph is written, or the capability has no Prior Art.
6. Write the Skill Brief at `plugins/isakhauge-skills/skills/<name>/SKILL.md`, in the form that [the Skill Brief reference](references/skill-brief.md) gives. Choose `task-type` and the invocation mode now: User-invoked is the default, and a Model-invoked Skill needs `invocation-reason`. Done when the file exists with `status: scoped`.
7. Write the evals before any body exists, in the format that [the eval case reference](references/eval-cases.md) gives. Done when `evals/trigger/` holds at least three positive cases and two near-miss negatives from sibling skills, and `evals/quality/` holds at least two cases.
8. Record the capability in `taxonomy.yaml`: add it under its Domain, or change its status from `planned` to `active` to close the Gap. Done when `TAX-001` passes.
9. Run the Harness MCP tool `lint` with the skill's name (`bun run harness lint <name>` from a shell). Done when it reports no errors. `BODY-003` stays as a warning until the body is drafted.
10. Report the name, the deliverable, the planned "Not for" clauses and any Prior Art paragraph. End by naming the next skill: `/isakhauge-skills:authoring-draft-skill <name>`.
