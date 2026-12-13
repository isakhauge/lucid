---
name: authoring-retire-skill
description: Retires a skill by deprecating it with a redirect to its successor, and routes its users there.
disable-model-invocation: true
argument-hint: "[skill name] [successor or none]"
metadata:
  domain: authoring
  task-type: mixed
  deliverable: a deprecated skill with a redirect to its successor
  version: 0.1.0
  status: active
  requires: isakhauge-skills:authoring-check-skill
---
This skill works in the isakhauge/skills repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill in `plugins/isakhauge-skills/skills/`, the reason to retire it, and its successor or `none`.

1. Find the skill folder and read its status. If there is no such folder, tell the user so and stop. If it is already `deprecated`, report its successor and stop. If the input asks to split or merge it into new skills, name `authoring-reshape-skills`; if it asks to fix the skill, name `authoring-refine-skill`; then stop. Done when the skill is `active`, `migrating` or `scoped`, and the input asks to retire it.
2. Check the reason. For an unused skill, run `bun run harness store query unused-skills` and quote the result. For a human decision, quote the user. Done when the reason has its evidence.
3. Choose the successor. Read the Front Door's routing table and the descriptions in the Domain, and pick the skill that takes over the job, or `none`. Show the user the skill, the reason and the successor, and ask for agreement: a human always decides a retirement. Write nothing until the user agrees. Done when the user has agreed.
4. Deprecate the skill. Set `metadata.status` to `deprecated` and `metadata.successor` to the successor's name or `none`. Start the description with "Deprecated: use `<successor>`.", or with "Deprecated: no successor." when there is none. Keep the folder and the body: the next Release PR after one plugin Release deletes the folder. Done when the frontmatter says so.
5. Route its users to the successor. In the Domain's Front Door, point the skill's row in the routing table to the successor, or remove the row when there is no successor. Change every `metadata.requires` and body reference that names the skill to name the successor. Done when a search finds the skill's name only in its own folder and in the redirects.
6. Run the Harness MCP tool `lint`. Done when it reports no errors, and each warning is fixed or explained to the user.
7. Report the deprecated skill, its successor, the reason with its evidence, and each file you changed. Write the report in full sentences. End by naming `isakhauge-skills:authoring-check-skill` for the successor, which now gets the retired skill's users. Done when the user has the report.
