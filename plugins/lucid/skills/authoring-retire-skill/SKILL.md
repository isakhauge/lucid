---
name: authoring-retire-skill
description: Retires a skill. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a deprecated skill with a redirect to its successor
  version: 0.5.0
  status: active
  requires: lucid:git lucid:workspace
---
## North star

A skill that is no longer needed is deprecated by a human decision, and every request that reached it now reaches its successor, or no skill when there is none.

## Moves

Input: the name of a skill in `plugins/lucid/skills/`, the reason to retire it, and its successor or `none`.

1. Find the skill folder and read its status. If there is no such folder, tell the user so and stop. If it is already `deprecated`, report its successor and stop. If the input asks to split or merge it into new skills, or to fix it, say so and stop: the Front Door routes the request. If the skill is a Front Door, a main or an extra one, or retiring it would remove a whole Skill Domain, tell the user that this is out of scope and stop. Done when the skill is an `active`, `migrating` or `scoped` Internal Skill, and the input asks to retire it.
2. Check the reason. For an unused skill, run `bun run harness store query unused-skills` and quote the result. For a human decision, quote the user. Done when the reason has its evidence.
3. Choose the successor. Read the routing tables of its Skill Domain's Front Doors and the descriptions in that Skill Domain, and pick the skill that takes over the job, or `none`. Show the user the skill, the reason and the successor, and ask for agreement. Done when the user has agreed.
4. Settle the checkout as [the worktree reference](references/worktrees.md) says. From here on, work there. Deprecate the skill. Set `metadata.status` to `deprecated` and `metadata.successor` to the successor's name or `none`. Put the redirect in front of the old description, and quote the whole value, since it holds a colon: `description: "Deprecated: use lucid:<successor>. <old description>"`, or `description: "Deprecated: no successor. <old description>"` when there is none. The old description keeps its what-clause and its closing "Internal to …" sentence. Keep the folder and the body: the next Release PR after one plugin Release deletes the folder. Done when the frontmatter says so.
5. Route its users to the successor, in the routing table of the retired skill's home, the Front Door that its name starts with. If the successor's home is another Front Door, fold the Situation into its row there and remove the row here. If it already has a row here, fold the retired skill's Situation into that row and remove the retired skill's row; otherwise point the row to `lucid:<successor>`. With `successor: none`, remove the row. Replace the skill in that Front Door's `metadata.requires` with the successor, or drop it when no row there Delegates to the successor. Change every body reference that names the skill. Leave its capability in `taxonomy.yaml`: the Release marks it retired. Done when a search for the skill's name finds it only in its own folder, the redirects, `taxonomy.yaml`, `CHANGELOG.md`, and eval and Baseline files.
6. Re-point the Front Door's trigger cases. Each case in `evals/trigger/` whose grader expects a Delegation to the retired skill now expects the successor, or is removed with `successor: none`. Done when no case expects the retired skill and the Front Door still has at least three trigger cases, one of them a `near-miss-<case>` (`EVAL-002`).
7. Run `bun run harness lint`. Done when it reports no errors, and each warning is fixed or explained to the user.
8. Commit as the worktree reference says, through `lucid:git`. Report the full path and the branch, the deprecated skill, its successor, the reason with its evidence, and each file you changed. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report, and an answer, if any, is carried out.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- Edit, and run `bun run harness`, only in the settled checkout. The Harness MCP tools read the session's own checkout, so use them only to look up a rule.
- A human always decides a retirement. Write nothing until the user agrees.
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A deprecated skill, agreed by the user, with its redirect and `metadata.successor`, its Front Door's row, `metadata.requires` and trigger cases pointing to the successor or removed, and lint with no errors. Then a report in full sentences: the skill, its successor, the reason with its evidence, and each file changed. Stop when the user has the report.
