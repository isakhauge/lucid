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
## North star

A Skill Brief becomes a skill that passes lint, follows the body template, and does what each of its eval cases expects, with its routing in place.

## Moves

Input: the name of a skill whose `SKILL.md` is a Skill Brief, in the form that [the Skill Brief reference](references/skill-brief.md) gives.

1. Read the Skill Brief at `plugins/lucid/skills/<name>/SKILL.md`. If there is no such folder, the input is a new idea, or the status is `active` or `migrating`, say so and stop: the Front Door routes the request. If the skill is an Internal Skill and its Front Door, `plugins/lucid/skills/<sd>/SKILL.md`, is a Skill Brief too, draft both in this change, the Front Door last. Done when each skill to draft has `status: scoped`.
2. Read every case in `evals/trigger/` and `evals/quality/`, and for an Internal Skill the Front Door's trigger cases that Delegate to it. They define the behavior the body must produce. Done when you can say what each case expects.
3. Read [the body template](references/body-template.md), and the rules the body must meet with the Harness MCP tool `skills-harness:standard_rule` (or `bun run harness standard rule <ID>`): at least `BODY-001`, `BODY-002`, `BODY-004`, `LANG-001` to `LANG-007`, `DL-001` to `DL-003`, `REQ-003`, `SIZE-001` and `SIZE-002`, and for a Front Door also `FM-006`, `FM-010`, `FM-011`, `SIZE-006`, `FD-002` and `EVAL-002`. Done when you know the template and each rule's statement.
4. Write the body in the template: `## North star`, `## Moves`, `## Invariants` and `## Definition of done`, and an optional section only when it holds what no other one does. Shape Moves by `metadata.task-type`, `sequential`, `judgment` or `mixed`, as the template says. A Front Door takes the shape of step 5, whatever its Task Type. In a `judgment` skill, give the reason behind each rule that is not obvious. Write Definition of done from `metadata.deliverable`. Steer by the positive target, and pair any prohibition with what to do instead. An Internal Skill's Moves first check the input, and when the input fits another row they say so and stop: the Front Door routes the request. Done when every eval case maps to a move, an invariant or the definition of done, and the headings pass `BODY-004`.
5. For a Front Door, write the routing table first: `| Situation | Delegate to | Expect back | Next step |`, with one row for each Internal Skill of the Skill Domain that is active or drafted in this change, from its planned row, naming it as `lucid:<name>`. Then write the steps: match the request to one row, or decline it in the Skill Domain's words and stop; Delegate with the Skill tool; compose the result; name the next step. Set `metadata.requires` to every Internal Skill as `lucid:<name>`, and every Front Door of a lower Layer that a row Delegates to. Write the description by `FM-006`, with the Identity Hook from the Skill Domain's entry in `GLOSSARY.md`, at most 300 characters, and keep the body under 1,000 tokens (`SIZE-006`). Done when every row's skill is in `metadata.requires` and the description opens with the hook, or the skill is not a Front Door.
6. Move reference material out of the body into `references/`, grouped by concept, one folder deep. Say for each link whether to read the target or run it. If a reference is already a Shared File in `shared/`, vendor it with `bun run harness vendor <shared path> <name>` instead of writing a copy. Done when the body stays under 2,000 tokens.
7. Name the Output Register. If the skill writes text for people, such as docs, pull requests, issues or commit messages, give that text's register in its own sentence. That text is never terse. Done when the register is named, or the skill writes no text for people.
8. Delegate each new term that two or more skills use to `lucid:language`, which settles its meaning, checks it for conflicts and writes the entry to `GLOSSARY.md` in the same change. An alias belongs there only when it is wrong everywhere. Done when every term that two or more skills use is in the Glossary.
9. Route an Internal Skill. Add the planned row from the Skill Brief's body line to its Front Door's routing table, in that table's columns, with `lucid:<name>` as the skill to Delegate to, and add `lucid:<name>` to the Front Door's `metadata.requires`. Keep a row that already Delegates to it. For a Front Door, set its Skill Domain's `status` in `layers.yaml` to `active`. Done when `INT-002` and `REQ-003` will pass, or the skill is a Front Door whose Skill Domain is active.
10. Set `metadata.status` to `active`, and keep `metadata.version` at 0.1.0. Done when the frontmatter says so.
11. If the skill is a Front Door or its description changed, run `bun run harness catalog`, which rewrites the Front Door catalog that `FD-003` checks. Done when it reports the catalog written, or neither applies.
12. Run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`). Done when it reports no errors, and each warning is fixed or explained to the user.
13. Report what the body covers, which eval case each part serves, and the routing row you added. Done when the user has the report.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- An Internal Skill's body never names a neighbor that a request belongs to. It names a skill only to Delegate to it, and a Front Door's routing table names each skill of its rows. A Boundaries entry describes the neighbor by its job and hands back to the Front Door.
- No `## Identity` section, no role line and no "You are…" in the body.

## Definition of done

The full skill folder at `plugins/lucid/skills/<name>/`: frontmatter with `status: active` and version 0.1.0, a body in the template whose Moves follow the Task Type, or the Front Door shape, and whose Definition of done agrees with `metadata.deliverable`, its references, its routing row in the Front Door if it is an Internal Skill, and any new Glossary entry, with lint reporting no errors. Then a report that maps each part of the body to the eval case it serves. Stop when the user has the report.
