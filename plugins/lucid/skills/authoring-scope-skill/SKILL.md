---
name: authoring-scope-skill
description: Scopes a new skill into a Skill Brief. Only loaded when Delegated by lucid:authoring; not for direct use.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a Skill Brief, plus evals/trigger and evals/quality cases
  version: 0.2.0
  status: active
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: a new idea, or an accepted Skill Suggestion that names a Gap in `taxonomy.yaml`.

1. Check the input. If it names a skill folder that exists, such as a Skill Brief to draft or a skill to judge, improve, split, merge or retire, say so and stop: the Front Door routes the request. Done when the input is a new idea or a Gap.
2. Place it. Read `layers.yaml` and pick the one Skill Domain whose `concern` fits the skill's deliverable. If none fits, tell the user that the idea needs a new Skill Domain, and stop. Done when one Skill Domain and one capability are chosen.
3. Name it `<sd>-<verb>-<object>`, where `<sd>` is the Skill Domain's id. Take the verb from the closed list in `taxonomy.yaml`, and take the object from the Glossary when a term fits. Done when the name passes `NAME-001` to `NAME-004`; fetch a rule's text with the Harness MCP tool `skills-harness:standard_rule`.
4. Run the collision check. Read the Situation of every row in the routing table of the Skill Domain's Front Door, and list the requests the new skill shares with each. Done when the new skill's Situation is distinct from every row, or you stop and propose a reshape to the user.
5. Check for Prior Art. If the capability in `taxonomy.yaml` has `prior-art`, write one paragraph for the user on what the own skill does better. Done when the paragraph is written, or the capability has no Prior Art.
6. Write the Skill Brief at `plugins/lucid/skills/<name>/SKILL.md`, in the form that [the Skill Brief reference](references/skill-brief.md) gives. Choose `task-type` now. The new skill is an Internal Skill: it sets `user-invocable: false`, and its description is a what-clause of at most 45 characters that starts with its verb, then "Only loaded when Delegated by lucid:<sd>; not for direct use." A Skill Domain without a Front Door gets one in the same change: scope it too, named with the Skill Domain's id. Done when the file exists with `status: scoped`.
7. Write the evals before any body exists, in the format that [the eval case reference](references/eval-cases.md) gives. Done when the Front Door's `evals/trigger/` holds at least three new cases that must Delegate to the new skill and one new `near-miss-…` case for a request outside the Skill Domain, the new skill holds `evals/trigger/direct-request/`, and its `evals/quality/` holds at least two cases.
8. Add the new skill's row to the Front Door's routing table: the Situation from step 4, `lucid:<name>` as the skill to Delegate to, and what to expect back. Add `lucid:<name>` to the Front Door's `metadata.requires`. Done when the row exists, which `INT-002` needs once the skill is active.
9. Record the capability in `taxonomy.yaml`: add it under its Skill Domain, or change its status from `planned` to `active` to close the Gap. Done when `TAX-001` passes.
10. Run the Harness MCP tool `skills-harness:lint` with the skill's name (`bun run harness lint <name>` from a shell). Done when it reports no errors. `BODY-003` stays as a warning until the body is drafted.
11. Report the name, the deliverable, the routing row and any Prior Art paragraph. Done when the user has the report.
