---
name: authoring-draft-skill
description: Drafts a skill from its Skill Brief. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: the full skill folder, written from a Skill Brief
  version: 0.3.0
  status: active
  requires: lucid:language
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill whose `SKILL.md` is a Skill Brief, in the form that [the Skill Brief reference](references/skill-brief.md) gives.

1. Read the Skill Brief at `plugins/lucid/skills/<name>/SKILL.md`. If there is no such folder, the input is a new idea, or the status is `active` or `migrating`, say so and stop: the Front Door routes the request. If the skill is an Internal Skill and its Front Door, `plugins/lucid/skills/<sd>/SKILL.md`, is a Skill Brief too, draft both in this change, the Front Door last. Done when each skill to draft has `status: scoped`.
2. Read every case in `evals/trigger/` and `evals/quality/`, and for an Internal Skill the Front Door's trigger cases that Delegate to it. They define the behavior the body must produce. Done when you can say what each case expects.
3. Read the rules the body must meet with the Harness MCP tool `skills-harness:standard_rule` (or `bun run harness standard rule <ID>`): at least `BODY-001`, `BODY-002`, `LANG-001` to `LANG-007`, `DL-001` to `DL-003`, `REQ-003`, `SIZE-001` and `SIZE-002`, and for a Front Door also `SIZE-006`, `FD-002` and `EVAL-002`. Done when you know each rule's statement.
4. Set the density and the shape from `metadata.task-type`. A `sequential` skill is numbered steps throughout, and may use terse fragments. A `mixed` skill uses numbered steps for the ordered part and prose for the rest, in full sentences. A `judgment` skill states the intent and the reason behind each rule that is not obvious, in full sentences, with numbered steps only where order matters. A Front Door takes the shape of step 6, whatever its task type. Done when you have chosen the register and the shape.
5. Write the body in that shape. End each numbered step with a checkable "Done when …", and let a body without steps say when the work is finished. Steer by the positive target, and pair any prohibition with what to do instead. An Internal Skill first checks the input, and when the input fits another row it says so and stops: the Front Door routes the request. It never names another skill. Done when every eval case maps to a step or a rule of the body.
6. For a Front Door, write the routing table first: `| Situation | Delegate to | Expect back | Next step |`, with one row for each Internal Skill of the Skill Domain that is active or drafted in this change, from its planned row, naming it as `lucid:<name>`. Then write the steps: match the request to one row, or decline it in the Skill Domain's words and stop; Delegate with the Skill tool; compose the result; name the next step. Set `metadata.requires` to every Internal Skill as `lucid:<name>`, and every Front Door of a lower Layer that a row Delegates to. Keep the description at most 150 characters, a what-clause then "Use when …", and the body under 1,000 tokens (`SIZE-006`). Done when every row's skill is in `metadata.requires`, or the skill is not a Front Door.
7. Move reference material out of the body into `references/`, grouped by concept, one folder deep. Say for each link whether to read the target or run it. If a reference is already a Shared File in `shared/`, vendor it with `bun run harness vendor <shared path> <name>` instead of writing a copy. Done when the body stays under 2,000 tokens.
8. Name the Output Register. If the skill writes text for people, such as docs, pull requests, issues or commit messages, give that text's register in its own sentence. That text is never terse. Done when the register is named, or the skill writes no text for people.
9. Delegate each new term that two or more skills use to `lucid:language`, which settles its meaning, checks it for conflicts and writes the entry to `GLOSSARY.md` in the same change. An alias belongs there only when it is wrong everywhere. Done when every term that two or more skills use is in the Glossary.
10. Route an Internal Skill. Add the planned row from the Skill Brief's body line to its Front Door's routing table, in that table's columns, with `lucid:<name>` as the skill to Delegate to, and add `lucid:<name>` to the Front Door's `metadata.requires`. Keep a row that already Delegates to it. For a Front Door, set its Skill Domain's `status` in `layers.yaml` to `active`. Done when `INT-002` and `REQ-003` will pass, or the skill is a Front Door whose Skill Domain is active.
11. Set `metadata.status` to `active`, and keep `metadata.version` at 0.1.0. Done when the frontmatter says so.
12. If the skill is a Front Door or its description changed, run `bun run harness catalog`, which rewrites the Front Door catalog that `FD-003` checks. Done when it reports the catalog written, or neither applies.
13. Run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`). Done when it reports no errors, and each warning is fixed or explained to the user.
14. Report what the body covers, which eval case each part serves, and the routing row you added. Done when the user has the report.
