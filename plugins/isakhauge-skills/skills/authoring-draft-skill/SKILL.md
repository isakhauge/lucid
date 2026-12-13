---
name: authoring-draft-skill
description: Drafts the body of a scoped skill from its Skill Brief, against the Skill Standard.
disable-model-invocation: true
argument-hint: "[skill name]"
metadata:
  domain: authoring
  task-type: mixed
  deliverable: the full skill folder, written from a Skill Brief
  version: 0.1.1
  status: active
  requires: isakhauge-skills:authoring-check-skill
---
This skill works in the isakhauge/skills repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill whose `SKILL.md` is a Skill Brief, in the form that [the Skill Brief reference](references/skill-brief.md) gives.

1. Read the Skill Brief at `plugins/isakhauge-skills/skills/<name>/SKILL.md`. If there is no such folder, or the input is a new idea, tell the user to run `authoring-scope-skill` and stop. If the status is `active` or `migrating`, tell the user to run `authoring-refine-skill` and stop. Done when the skill has `status: scoped`.
2. Read every case in `evals/trigger/` and `evals/quality/`. They define the behavior the body must produce. Done when you can say what each case expects.
3. Read the rules the body must meet with the Harness MCP tool `standard_rule`: at least `BODY-001`, `BODY-002`, `LANG-001` to `LANG-005`, `SIZE-001` and `SIZE-002`. Done when you know each rule's statement.
4. Set the density from `metadata.task-type`. A `sequential` skill may use terse fragments. `mixed` and `judgment` skills keep full sentences. Done when you have chosen the register.
5. Write the body. Give steps as a numbered list, and end each step with a checkable "Done when …". Steer by the positive target, and pair any prohibition with what to do instead. Done when every eval case maps to a step.
6. Move reference material out of the body into `references/`, grouped by concept, one folder deep. Say for each link whether to read the target or run it. If a reference is already a Shared File in `shared/`, vendor it with `bun run harness vendor <shared path> <name>` instead of writing a copy. Done when the body stays under 2,000 tokens.
7. Name the Output Register. If the skill writes text for people, such as docs, pull requests, issues or commit messages, give that text's register in its own sentence. That text is never terse. Done when the register is named, or the skill writes no text for people.
8. Add each new term to `GLOSSARY.md` in the same change, in its `**Term**:` and `_Avoid_:` form. List an alias only when it is wrong everywhere. Done when every term that two or more skills use is in the Glossary.
9. Set `metadata.status` to `active`, and keep `metadata.version` at 0.1.0. Done when the frontmatter says so.
10. Run the Harness MCP tool `lint` with the skill's name (`bun run harness lint <name>` from a shell). Done when it reports no errors, and each warning is fixed or explained to the user.
11. Report what the body covers and which eval case each step serves. End by naming the next skill: `isakhauge-skills:authoring-check-skill`, which runs the lint and the Evals.
