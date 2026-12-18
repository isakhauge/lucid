---
name: authoring-retire-skill
description: Retires a skill and redirects its users. Only loaded when Delegated by lucid:authoring; not for direct use.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a deprecated skill with a redirect to its successor
  version: 0.1.0
  status: active
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill in `plugins/lucid/skills/`, the reason to retire it, and its successor or `none`.

1. Find the skill folder and read its status. If there is no such folder, tell the user so and stop. If it is already `deprecated`, report its successor and stop. If the input asks to split or merge it into new skills, or to fix it, say so and stop: the Front Door routes the request. Done when the skill is `active`, `migrating` or `scoped`, and the input asks to retire it.
2. Check the reason. For an unused skill, run `bun run harness store query unused-skills` and quote the result. For a human decision, quote the user. Done when the reason has its evidence.
3. Choose the successor. Read the routing table of its Skill Domain's Front Door and the descriptions in that Skill Domain, and pick the skill that takes over the job, or `none`. Show the user the skill, the reason and the successor, and ask for agreement: a human always decides a retirement. Write nothing until the user agrees. Done when the user has agreed.
4. Deprecate the skill. Set `metadata.status` to `deprecated` and `metadata.successor` to the successor's name or `none`. Start the description with "Deprecated: use lucid:<successor>.", or with "Deprecated: no successor." when there is none. Keep the folder and the body: the next Release PR after one plugin Release deletes the folder. Done when the frontmatter says so.
5. Route its users to the successor. In its Skill Domain's Front Door, point the skill's row in the routing table to the successor as `lucid:<successor>`, or remove the row when there is no successor. Change every `metadata.requires` and body reference that names the skill to name the successor. Done when a search finds the skill's name only in its own folder and in the redirects.
6. Run the Harness MCP tool `skills-harness:lint`. Done when it reports no errors, and each warning is fixed or explained to the user.
7. Report the deprecated skill, its successor, the reason with its evidence, and each file you changed. Write the report in full sentences. Done when the user has the report.
