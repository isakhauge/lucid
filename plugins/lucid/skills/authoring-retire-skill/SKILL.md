---
name: authoring-retire-skill
description: Retires a skill. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a deprecated skill with a redirect to its successor
  version: 0.3.0
  status: active
---
## North star

A skill that is no longer needed is deprecated by a human decision, and every request that reached it now reaches its successor, or no skill when there is none.

## Moves

Input: the name of a skill in `plugins/lucid/skills/`, the reason to retire it, and its successor or `none`.

1. Find the skill folder and read its status. If there is no such folder, tell the user so and stop. If it is already `deprecated`, report its successor and stop. If the input asks to split or merge it into new skills, or to fix it, say so and stop: the Front Door routes the request. If the skill is a Front Door, or retiring it would remove a whole Skill Domain, tell the user that this is out of scope and stop. Done when the skill is an `active`, `migrating` or `scoped` Internal Skill, and the input asks to retire it.
2. Check the reason. For an unused skill, run `bun run harness store query unused-skills` and quote the result. For a human decision, quote the user. Done when the reason has its evidence.
3. Choose the successor. Read the routing table of its Skill Domain's Front Door and the descriptions in that Skill Domain, and pick the skill that takes over the job, or `none`. Show the user the skill, the reason and the successor, and ask for agreement. Done when the user has agreed.
4. Deprecate the skill. Set `metadata.status` to `deprecated` and `metadata.successor` to the successor's name or `none`. Put the redirect in front of the old description, and quote the whole value, since it holds a colon: `description: "Deprecated: use lucid:<successor>. <old description>"`, or `description: "Deprecated: no successor. <old description>"` when there is none. The old description keeps its what-clause and its closing "Internal to …" sentence. Keep the folder and the body: the next Release PR after one plugin Release deletes the folder. Done when the frontmatter says so.
5. Route its users to the successor, in its Skill Domain's Front Door. If the successor already has a row, fold the retired skill's Situation into that row and remove the retired skill's row; otherwise point the row to `lucid:<successor>`. With `successor: none`, remove the row. Replace the skill in the Front Door's `metadata.requires` with the successor, or drop it with `successor: none`. Change every body reference that names the skill. Leave its capability in `taxonomy.yaml`: the Release marks it retired. Done when a search for the skill's name finds it only in its own folder, the redirects, `taxonomy.yaml`, `CHANGELOG.md`, and eval and Baseline files.
6. Re-point the Front Door's trigger cases. Each case in `evals/trigger/` whose grader expects a Delegation to the retired skill now expects the successor, or is removed with `successor: none`. Done when no case expects the retired skill and the Front Door still has at least three trigger cases, one of them a `near-miss-<case>` (`EVAL-002`).
7. Run the Harness MCP tool `skills-harness:lint` (or `bun run harness lint`). Done when it reports no errors, and each warning is fixed or explained to the user.
8. Report the deprecated skill, its successor, the reason with its evidence, and each file you changed. Done when the user has the report.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- A human always decides a retirement. Write nothing until the user agrees.
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

## Definition of done

A deprecated skill, agreed by the user, with its redirect and `metadata.successor`, its Front Door's row, `metadata.requires` and trigger cases pointing to the successor or removed, and lint with no errors. Then a report in full sentences: the skill, its successor, the reason with its evidence, and each file changed. Stop when the user has the report.
