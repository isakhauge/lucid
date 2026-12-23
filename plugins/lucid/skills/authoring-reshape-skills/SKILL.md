---
name: authoring-reshape-skills
description: Reshapes skills. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a new skill set from a split or merge
  version: 0.4.0
  status: active
  requires: lucid:git lucid:workspace
---
## North star

The jobs of the old skills live on in a new set where each skill has one verb and one deliverable, every old eval case has a new owner, and nothing still points at a parent.

## Principles

- Evidence before design. A split or merge without a trigger only moves text around, and the new set inherits the old problem.
- The user agrees before anything is written, because a reshape renames skills that other people Delegate to.
- The halves of a split know where each other's job begins, so each new skill's Boundaries describe the other's job.

## Moves

Input: one skill to split, or two or more skills to merge, with the reason. If the input asks for smaller fixes, or to remove a skill with no new set, say so and stop: the Front Door routes the request. If a skill to split or merge is a Front Door, or the change would remove a whole Skill Domain, tell the user that this is out of scope and stop.

Confirm first, and write nothing until the user agrees to the Design. Verify and Report last.

- **Confirm** the trigger and name its evidence. A split needs one of these: the skill fails the atomicity test (one verb, one deliverable), its body is still over 5,000 tokens after disclosure, or a branch needs its own invocation. A merge needs one of these: a collision that a "Not for" clause cannot fix (`bun run harness collisions`), or high co-invocation (`bun run harness store query merge-candidates`).
- **Design** the new set. Give each new skill one verb from `taxonomy.yaml`, one deliverable and a name that passes `NAME-001` to `NAME-004`. Show the user the old skills, the new names and deliverables, which job moves where, and the version each new skill starts at, and ask for agreement.
- **Carry the evals over.** List every case of the old skills: the Front Door's trigger cases that Delegate to them, and their own quality and `direct-request` cases. Give each one a new owner: a trigger case stays at the Front Door and Delegates to the new skill that must do the job, and a quality case moves to that skill.
- **Write** in the right checkout. Settle the checkout as [the worktree reference](references/worktrees.md) says. From here on, work there. Make each new skill folder: frontmatter, the carried-over evals, then the body in [the body template](references/body-template.md), built from the parents' moves. An Internal Skill sets `user-invocable: false`, and its description is a what-clause that starts with the name's verb (`NAME-004`), then "Internal to lucid:<sd>.", where `<sd>` is its Skill Domain. Set `metadata.status` to `active`. Set `metadata.version` from the highest parent version with a breaking bump: from 1.0.0 up it is MAJOR (1.4.2 becomes 2.0.0); below 1.0.0 it is MINOR (0.3.1 becomes 0.4.0), because a skill reaches 1.0.0 only in the Release after its Evals first pass and its first Baseline is recorded.
- **Deprecate** each parent. Set `metadata.status` to `deprecated` and `metadata.successor` to the new skill that takes most of its jobs. Put the redirect in front of the old description, and quote the whole value, since it holds a colon: `description: "Deprecated: use lucid:<successor>. <old description>"`. The old description keeps its what-clause and, for an Internal Skill, its closing "Internal to …" sentence. Keep the parent folder: the next Release PR after one plugin Release deletes it.
- **Re-point** the references in the same change. In the Front Door's routing table, replace each parent's row with the rows of the new skills that take its jobs, each Delegating to `lucid:<name>`. In its `metadata.requires`, replace each parent with the new skills. Change every body reference that names a parent. Add each new skill to `taxonomy.yaml` as an `active` capability, and leave the parents' capabilities there: the Release marks them retired.
- **Record** the lineage under `## Unreleased` in `CHANGELOG.md`, one line for each parent with its new skills. Create the file and the section when they are missing.
- **Verify**: run `bun run harness catalog` if the Front Door's description changed. Then run `bun run harness lint` and `bun run harness collisions`. When both are clean, stage the new files and run `bun run test`, which checks counts and lists that lint does not. Save all output to a temporary file. Fix what the reshape broke, rerun only after a fix, and report other failures.
- **Report** once the change is settled. Commit as the worktree reference says, through `lucid:git`. Give the full path and the branch, the new set, the version of each skill, where each old eval case went, and the lint and test results. In a worktree of a Mission, end with the question what happens to the branch, as the reference says.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- Edit, and run `bun run harness`, only in the settled checkout. The Harness MCP tools read the session's own checkout, so use them only to look up a rule.
- Write nothing until the user agrees to the new set.
- Every old case has an owner. Each new Internal Skill has an `evals/trigger/direct-request/` case and at least two quality cases, and the Front Door keeps at least three trigger cases, one of them a `near-miss-<case>`.
- A search for each parent's name finds it only in the parent's own folder, its redirects, `taxonomy.yaml`, `CHANGELOG.md`, and eval and Baseline files.
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A new skill set, agreed by the user: each new folder in the body template with its carried-over evals and its version, each parent deprecated with its redirect, the Front Door's rows and `metadata.requires` re-pointed, `taxonomy.yaml` and the `CHANGELOG.md` lineage updated, lint with no errors, no new skill pair flagged by `bun run harness collisions`, and no test broken by the change. Then a report in full sentences: the new set, the version of each skill, where each old eval case went, and the lint and test results. Stop when the user has the report.
