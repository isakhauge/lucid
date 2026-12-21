---
name: authoring-reshape-skills
description: Reshapes skills by split or merge. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a new skill set from a split or merge
  version: 0.3.0
  status: active
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: one skill to split, or two or more skills to merge, with the reason.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Confirm the trigger. A split needs one of these: the skill fails the atomicity test (one verb, one deliverable), its body is still over 5,000 tokens after disclosure, or a branch needs its own invocation. A merge needs one of these: a collision that a "Not for" clause cannot fix (`bun run harness collisions`), or high co-invocation (`bun run harness store query merge-candidates`). If the input asks for smaller fixes, or to remove a skill with no new set, say so and stop: the Front Door routes the request. If a skill to split or merge is a Front Door, or the change would remove a whole Skill Domain, tell the user that this is out of scope and stop. Done when you can name the trigger, with its evidence.
2. Design the new set. Give each new skill one verb from `taxonomy.yaml`, one deliverable and a name that passes `NAME-001` to `NAME-004`. Show the user the old skills, the new names and deliverables, which job moves where, and the version each new skill starts at (step 4), and ask for agreement. Write nothing until the user agrees. Done when the user has agreed to the new set.
3. Carry the evals over. List every case of the old skills: the Front Door's trigger cases that Delegate to them, and their own quality and `direct-request` cases. Give each one a new owner: a trigger case stays at the Front Door and Delegates to the new skill that must do the job, and a quality case moves to that skill. Done when every old case has an owner, each new Internal Skill has an `evals/trigger/direct-request/` case and at least two quality cases, and the Front Door keeps at least three trigger cases, one of them a `near-miss-<case>`.
4. Write each new skill folder: frontmatter, the carried-over evals, then the body, built from the parents' steps. An Internal Skill sets `user-invocable: false`, and its description is a what-clause that starts with the name's verb (`NAME-004`), then "Internal to lucid:<sd>.", where `<sd>` is its Skill Domain. Set `metadata.status` to `active`. Set `metadata.version` from the highest parent version with a breaking bump: from 1.0.0 up it is MAJOR (1.4.2 becomes 2.0.0); below 1.0.0 it is MINOR (0.3.1 becomes 0.4.0), because a skill reaches 1.0.0 only in the Release after its Evals first pass and its first Baseline is recorded. Done when each new folder exists.
5. Deprecate each parent. Set `metadata.status` to `deprecated` and `metadata.successor` to the new skill that takes most of its jobs. Put the redirect in front of the old description, and quote the whole value, since it holds a colon: `description: "Deprecated: use lucid:<successor>. <old description>"`. The old description keeps its what-clause and, for an Internal Skill, its closing "Internal to …" sentence. Keep the parent folder: the next Release PR after one plugin Release deletes it. Done when every parent is deprecated.
6. Update the references in the same change. In the Front Door's routing table, replace each parent's row with the rows of the new skills that take its jobs, each Delegating to `lucid:<name>`. In its `metadata.requires`, replace each parent with the new skills. Change every body reference that names a parent. Add each new skill to `taxonomy.yaml` as an `active` capability, and leave the parents' capabilities there: the Release marks them retired. Done when a search for each parent's name finds it only in the parent's own folder, its redirects, `taxonomy.yaml`, `CHANGELOG.md`, and eval and Baseline files.
7. Record the lineage under `## Unreleased` in `CHANGELOG.md`, one line for each parent with its new skills. Create the file and the section when they are missing. Done when the lineage is recorded.
8. Run `bun run harness catalog` if the Front Door's description changed. Then run the Harness MCP tool `skills-harness:lint` (or `bun run harness lint`), then `bun run harness collisions`. Done when lint reports no errors and no new skill pair is flagged.
9. Report the new set, the version of each skill, where each old eval case went, and the lint result. Write the report in full sentences. Done when the user has the report.
