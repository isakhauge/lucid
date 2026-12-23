---
name: authoring-scope-skill
description: Scopes a new skill. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a Skill Brief, plus evals/trigger and evals/quality cases
  version: 0.6.0
  status: active
  requires: lucid:git lucid:workspace
---
## North star

A new idea becomes a Skill Brief with a place, a name, a routing row distinct from every other row, and eval cases that define its behavior before any body exists.

## Moves

Input: a new idea, or an accepted Skill Suggestion that names a Gap in `taxonomy.yaml`.

1. Check the input. If it names a skill folder that exists, such as a Skill Brief to draft or a skill to judge, improve, split, merge or retire, say so and stop: the Front Door routes the request. Done when the input is a new idea or a Gap.
2. Place it. Read `layers.yaml` and pick the one Skill Domain whose `concern` fits the skill's deliverable. If none fits, the idea needs a new Skill Domain: propose an id (one lowercase word), a one-sentence concern, a Layer lower than the highest one in `layers.yaml`, the apex, so that the Skill Domain there can suggest the new Front Door, and higher than the Layer of each Skill Domain it will Delegate to, and an Identity Hook. Read every `Its Identity Hook is _<hook>_.` line in `GLOSSARY.md` first: the hook takes a metaphor family of its own, and its core noun is in no other Skill Domain's hook. Ask the user to agree, and write nothing until they do. Done when one Skill Domain, existing or agreed, and one capability are chosen.
3. Name it `<sd>-<verb>-<object>`, where `<sd>` is the Skill Domain's id. Take the verb from the closed list in `taxonomy.yaml`, and the object from the Glossary when a term fits. Done when the name passes `NAME-001` to `NAME-004`; fetch a rule's text with the Harness MCP tool `lucid-harness:standard_rule` (or `bun run harness standard rule <ID>`).
4. Run the collision check. Read the Situation of every row in the routing table of the Skill Domain's Front Door, and list the requests the new skill shares with each. If a row already covers the idea, say which and stop: the Front Door routes the request. Done when the new skill's Situation is distinct from every row, or there are no rows yet.
5. Check the room. Run `bun run harness lint <name>` with any skill's name: it reports the characters left in the skill listing (`SIZE-005`). Each new skill takes 11 characters plus its name and its description, and a new Skill Domain adds two skills. If they do not fit, write nothing and stop. Give the user the characters left and needed, and the choices: shorten descriptions of other skills, merge or retire a skill, or wait. Done when the new skills fit, or the user has the choices.
6. Check for Prior Art. If the capability in `taxonomy.yaml` has `prior-art`, write one paragraph for the user on what the own skill does better. Done when it is written, or there is no Prior Art.
7. Settle the checkout as [the worktree reference](references/worktrees.md) says. From here on, work there. If step 2 chose a new Skill Domain, open it as [this reference](references/new-domain.md) says. Done when `layers.yaml` holds the planned entry, the Glossary entry names the hook, and the Front Door's Skill Brief exists, or the Skill Domain existed already.
8. Write the Skill Brief at `plugins/lucid/skills/<name>/SKILL.md`, as [the Skill Brief reference](references/skill-brief.md) says. Choose `task-type` now. The new skill is an Internal Skill: it sets `user-invocable: false`, and its description is a what-clause that starts with its verb, then "Internal to lucid:<sd>." Keep the what-clause to the verb and its object, about 20 characters: all skills share the skill listing. End the body line with the planned routing row: the Situation from step 4, what the Front Door should expect back, and the next step. Done when the file exists with `status: scoped` and its planned row.
9. Write the evals, in the format that [the eval case reference](references/eval-cases.md) gives. Done when the Front Door's `evals/trigger/` holds at least three new cases that must Delegate to the new skill and one `near-miss-<case>` for a request outside the Skill Domain, the new skill holds `evals/trigger/direct-request/`, and its `evals/quality/` holds at least two cases.
10. Record the capability in `taxonomy.yaml`: add it under its Skill Domain, or change its status from `planned` to `active` to close the Gap. Done when `TAX-001` passes.
11. Run `bun run harness lint <name>`. When it reports no errors, stage the new files and run `bun run test`, which checks counts and lists that lint does not. Save all output to a temporary file. Fix what the change broke, rerun only after a fix, and report other failures. Done when no error and no test broken by the change is left. `BODY-003` stays as a warning until the body is drafted.
12. Commit as the worktree reference says, through `lucid:git`. Report the full path and the branch, the name, the deliverable, the planned routing row, any new Skill Domain with its Layer and Identity Hook, any Prior Art paragraph, and the lint and test results. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report and any answer is carried out.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- Edit, and run `bun run harness`, only in the settled checkout. The Harness MCP tools read the session's own checkout, so use them only to look up a rule.
- Write the evals before any body exists. The Skill Brief's body stays one line, with no steps.
- Scope adds no row to the Front Door's routing table and no `metadata.requires` entry: the draft step adds both from the planned row.
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A Skill Brief at `plugins/lucid/skills/<name>/SKILL.md` with `status: scoped` and its planned row, its trigger cases on the Front Door, its `direct-request` and quality cases, its capability in `taxonomy.yaml`, lint with no errors, and no test broken by the change; for a new Skill Domain also its `layers.yaml` entry, its Glossary entry with the Identity Hook, and its Front Door's Skill Brief. Then the report of step 12. Stop when the user has it.
