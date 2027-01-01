# authoring-scope-skill

Scopes a new skill.

## North star

A new idea becomes a Skill Brief with a place, a name, a routing row distinct from every other row, and example requests that define its behavior before any body exists.

## Moves

Input: a new idea for a skill.

1. Check the input. If it names a skill that exists, such as a Skill Brief to draft or a skill to judge, improve, split, merge or retire, say so and stop: the Front Door routes the request. Done when the input is a new idea.
2. Place it. Read `plugins/lucid/skills/inventory/assets/layers.yaml` and pick the one Skill Domain whose `concern` fits the skill's deliverable. Then pick its home, the one Front Door that will Delegate to it: the main one, named with the Skill Domain's id, or one listed under its `doors` whose `concern` fits better. If no Skill Domain fits, propose a new one, as the last part says. Ask the user to agree, and write nothing until they do. Done when one Skill Domain and one home are agreed.
3. Name it `<door>-<verb>-<object>`, where `<door>` is its home. Take one plain verb for what it does, and the object from `GLOSSARY.md` when a term fits. Done when no other skill has the name, and none of the same Skill Domain has the same verb and object in other words.
4. Look for overlap. Read the Situation of every row in the routing tables of the Skill Domain's Front Doors, and list the requests the new skill shares with each. If a row already covers the idea, say which and stop: the Front Door routes the request. Done when the new skill's Situation is distinct from every row.
5. Settle the checkout as [the worktree reference](worktrees.md) says. From here on, work there. Done when it is settled.
6. Write the Skill Brief, as [the Skill Brief reference](skill-brief.md) says. Done when the file holds each part of its form.
7. Run `bun run skills check`. Done when it reports no error. The warning about the Skill Brief stays until the body is drafted.
8. Commit as the worktree reference says, through [git](../../git/SKILL.md). Report the full path and the branch, the name, the deliverable, the planned row, the example requests, and any new Skill Domain with its Layer and Identity Hook. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report and any answer is carried out.

## A new Skill Domain

A full Front Door is no reason for one when the output fits an existing `concern`. Propose four things, and go on when the user agrees to all:

- an id: one lowercase word, at most 12 letters, that is no Front Door yet;
- a concern: one sentence;
- a Layer: below the highest one in `layers.yaml`, and above the Layer of each Skill Domain it will Delegate to;
- an Identity Hook: a short image with a metaphor of its own. Read every `Its Identity Hook is _<hook>_.` line in `GLOSSARY.md` first.

Then add the entry to `layers.yaml` with the status `planned`, its term to `GLOSSARY.md`, ending in the line with its hook, and a Skill Brief for its Front Door.

## Invariants

- This skill works in a checkout of the Lucid repo. In any other repo, tell the user so and stop.
- Write the example requests before any body exists. A Skill Brief holds no steps.
- Scope adds no row to the routing table: the draft step adds it from the planned row.
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A Skill Brief with each part of its form, in the folder of its home, and `bun run skills check` with no error; for a new Skill Domain also its `layers.yaml` entry, its Glossary entry and its Front Door's Skill Brief. Then the report of step 8. Stop when the user has it.
