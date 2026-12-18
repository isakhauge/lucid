---
name: authoring-reshape-skills
description: Reshapes skills by a split or a merge. Only loaded when Delegated by lucid:authoring; not for direct use.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a new skill set from a split or merge
  version: 0.1.0
  status: active
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: one skill to split, or two or more skills to merge, with the reason.

1. Confirm the trigger. A split needs one of these: the skill fails the atomicity test (one verb, one deliverable), its body is still over 5,000 tokens after disclosure, or a branch needs its own invocation. A merge needs one of these: a collision that a "Not for" clause cannot fix (`bun run harness collisions`), or high co-invocation (`bun run harness store query merge-candidates`). If the input asks for smaller fixes, or to remove a skill with no new set, say so and stop: the Front Door routes the request. Done when you can name the trigger, with its evidence.
2. Design the new set. Give each new skill one verb from `taxonomy.yaml`, one deliverable and a name that passes `NAME-001` to `NAME-004`. Show the user the old skills, the new names and deliverables, and which job moves where, and ask for agreement. Write nothing until the user agrees. Done when the user has agreed to the new set.
3. Carry the evals over. List every case of the old skills: the Front Door's trigger cases that Delegate to them, and their own quality and `direct-request` cases. Give each one a new owner: a trigger case stays at the Front Door and Delegates to the new skill that must do the job, and a quality case moves to that skill. Done when every old case has an owner, each new Internal Skill has an `evals/trigger/direct-request/` case and at least two quality cases, and the Front Door keeps at least three trigger cases, one of them a `near-miss-…` case.
4. Write each new skill folder: frontmatter, the carried-over evals, then the body, built from the parents' steps. An Internal Skill sets `user-invocable: false`, and its description ends with "Only loaded when Delegated by lucid:<sd>; not for direct use.", where `<sd>` is its Skill Domain. Set `metadata.version` to the highest parent version with a MAJOR bump (1.4.2 becomes 2.0.0; 0.3.1 becomes 1.0.0). Done when each new folder exists.
5. Deprecate each parent. Set `metadata.status` to `deprecated`, set `metadata.successor` to the new skill that takes most of its jobs, and start its description with "Deprecated: use lucid:<successor>." Keep the parent folder: the next Release PR after one plugin Release deletes it. Done when every parent is deprecated.
6. Update the references in the same change: the capabilities in `taxonomy.yaml`, the routing table of the new skills' Front Door, with a row that Delegates to each new Internal Skill as `lucid:<name>`, and every `metadata.requires` and body reference that names a parent. Done when a search finds the parent names only in the parents themselves and in their redirects.
7. Record the lineage under `## Unreleased` in `CHANGELOG.md`, one line for each parent with its new skills. Create the file and the section when they are missing. Done when the lineage is recorded.
8. Run the Harness MCP tool `skills-harness:lint`, then `bun run harness collisions`. Done when lint reports no errors and no new skill pair is flagged.
9. Report the new set, the version of each skill, where each old eval case went, and the lint result. Write the report in full sentences. Done when the user has the report.
