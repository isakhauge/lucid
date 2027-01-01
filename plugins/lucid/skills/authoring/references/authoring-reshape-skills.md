# authoring-reshape-skills

Reshapes skills.

## North star

The jobs of the old skills live on in a new set where each skill has one verb and one deliverable, and nothing still points at an old one.

## Principles

- Evidence before design. A split or merge without a trigger only moves text around, and the new set inherits the old problem.
- The user agrees before anything is written, because a reshape renames skills that others Delegate to.
- The halves of a split know where each other's job begins, so each new skill's Boundaries describe the other's job.

## Moves

Input: one skill to split, two or more to merge, or a full Front Door that needs an extra one beside it, with the reason. If the input asks for smaller fixes, or to remove a skill with no new set, say so and stop: the Front Door routes the request. To merge Front Doors, or to make or remove a whole Skill Domain, is out of scope: tell the user so and stop.

Confirm first, and write nothing until the user agrees to the Design. Verify and Report last.

- **Confirm** the trigger and name its evidence. For an extra Front Door, read [this reference](open-front-door.md): it adds to each move from here to Record. A split needs one of these: the skill has more than one verb or deliverable, its body is still over 5,000 tokens after detail moved to references, or a branch needs its own row. A merge needs one of these: requests that fit both rows, with examples, or two skills that are always used together.
- **Design** the new set. Give each new skill one verb, one deliverable and a name in the form `<door>-<verb>-<object>`. Show the user the old skills, the new names and deliverables, and which job moves where, and ask for agreement.
- **Write** in the right checkout. Settle the checkout as [the worktree reference](worktrees.md) says. From here on, work there. Write each new skill in [the body template](body-template.md), built from the old moves.
- **Re-point** the references in the same change. Replace the old rows in the Front Door's routing table, change every link and mention of an old skill, and delete its file.
- **Record** the change under `## Unreleased` in `CHANGELOG.md`, one line for each old skill with its new ones. Create the section if it is missing.
- **Verify**: run `bun run skills sync`, `bun run skills check` and `bun run test`. Fix what the reshape broke, and report other failures.
- **Report** once the change is settled. Commit as the worktree reference says, through [git](../../git/SKILL.md). Give the full path and the branch, the new set, where each old job went, and the results of the checks. In a worktree of a Mission, end with the question what happens to the branch, as the reference says.

## Invariants

- This skill works in a checkout of the Lucid repo. In any other repo, tell the user so and stop.
- Write nothing until the user agrees to the new set.
- Every invariant of an old skill has a place in the new set, or is named to the user as cut, with the reason.
- A search for an old name finds it only in `CHANGELOG.md` and `docs/adr/`.
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A new skill set, agreed by the user, with its rows and links in place, the old files gone, its line in `CHANGELOG.md`, and no check or test broken by the change. Then a report in full sentences. Stop when the user has the report.
