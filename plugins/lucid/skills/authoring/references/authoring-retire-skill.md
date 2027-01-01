# authoring-retire-skill

Retires a skill.

## North star

A skill that is no longer needed is gone by a human decision, and every request that reached it now reaches its successor, or no skill when there is none.

## Moves

Input: the name of an Internal Skill of Lucid, the reason to retire it, and its successor or `none`.

1. Find the skill. If there is none, tell the user so and stop. If the input asks to split or merge it into new skills, or to fix it, say so and stop: the Front Door routes the request. If it is a Front Door, tell the user that this is out of scope and stop. Done when the input asks to retire an Internal Skill.
2. Check the reason. Ask the user for it if it is missing, and quote them. Done when the reason is known.
3. Choose the successor. Read the routing tables of its Skill Domain's Front Doors, and pick the skill that takes over the job, or `none`. List each file that links to the skill or names it. Show the user the skill, the reason, the successor and the list, and ask for agreement. Done when the user has agreed.
4. Settle the checkout as [the worktree reference](worktrees.md) says. From here on, work there. Done when it is settled.
5. Send its users to the successor: fold its Situation into the successor's row, or remove the row with `none`. Change every link and mention. Then delete its file, and each reference and script that nothing else links to. Done when a search for its name finds it only in `CHANGELOG.md` and `docs/adr/`.
6. Add a line under `## Unreleased` in `CHANGELOG.md`: what is gone and what takes its place. Run `bun run skills sync`, `bun run skills check` and `bun run test`. Done when nothing is broken by the change.
7. Commit as the worktree reference says, through [git](../../git/SKILL.md). Report the full path and the branch, the skill, its successor, the reason, and each file you changed or deleted. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report, and an answer, if any, is carried out.

## Invariants

- This skill works in a checkout of the Lucid repo. In any other repo, tell the user so and stop.
- A human always decides a retirement. Write and delete nothing until the user agrees.
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

The skill is gone, agreed by the user, its requests go to the successor or to none, and no check or test is broken. Then a report in full sentences. Stop when the user has the report.
