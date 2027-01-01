# authoring-draft-skill

Drafts a skill.

## North star

A Skill Brief becomes a skill that follows the body template and does what each of its example requests needs, with its routing in place.

## Moves

Input: the name of a skill that is a Skill Brief, in the form that [the Skill Brief reference](skill-brief.md) gives.

1. Read the Skill Brief. If it is not in this checkout, ask [workspace](../../workspace/SKILL.md) for a Mission whose worktree holds it, and read it there. If it is in neither, the input is a new idea, or the skill has a full body, say so and stop: the Front Door routes the request. If its Front Door is a Skill Brief too, draft both in this change, the Front Door last. Done when you can say what each example request needs.
2. Read [the body template](body-template.md), and one finished skill of the same Skill Domain for its tone. Done when you know the template.
3. Settle the checkout as [the worktree reference](worktrees.md) says. It starts from the commit that holds the Skill Brief. From here on, work there. Done when it is settled.
4. Write the body in the template, in place of the Skill Brief. Shape Moves by the Task Type. In a `judgment` skill, give the reason behind each rule that is not obvious. Write Definition of done from the deliverable. Steer by the positive target, and pair any prohibition with what to do instead. An Internal Skill's Moves first check the input, and when the input fits another row they say so and stop: the Front Door routes the request. Done when every example request maps to a move, an invariant or the definition of done.
5. Keep it neutral. Describe an ability and not the tool of one platform: "the platform's question dialog, if it has one", "one subagent each, if available". Say what to do where the ability is missing. Done when the text holds no name of a model, of an agent or of an agent's own tool or variable.
6. For a Front Door, read [the Front Door reference](front-door.md) and follow it. Done when its table has every row and its description opens with the hook, or the skill is not a Front Door.
7. Move long detail out of the body into a file of its own in `references/` of the same Front Door. Say for each link whether to read the target or run it. If two Front Doors need the file, put its source in `shared/references/`, copy it to both, and run `bun run skills sync`. Done when the body stays under about 2,500 tokens.
8. If the skill writes text for people, such as docs, issues or commit messages, give that text's register in its own sentence. That text is never terse. Done when the register is named, or the skill writes no such text.
9. Delegate each new term that two or more skills use to [language](../../language/SKILL.md), which writes its entry to `GLOSSARY.md`: name your checkout, so that it edits there. Done when every such term is in the Glossary.
10. Route an Internal Skill: add its planned row to its Front Door's routing table, with a link to its file. For a main Front Door, set its Skill Domain's `status` in `layers.yaml` to `active`. Done when the Front Door links to it, or the Skill Domain is active.
11. Run `bun run skills sync`, and then `bun run skills check`. Done when it reports no error and no warning about this skill.
12. Commit as the worktree reference says, through [git](../../git/SKILL.md). Report the full path and the branch, what the body covers, which part serves each example request, and the row you added. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report, and an answer, if any, is carried out.

## Invariants

- This skill works in a checkout of the Lucid repo. In any other repo, tell the user so and stop.
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.
- An Internal Skill never names a neighbor that a request belongs to. It names a skill only to Delegate to it. A Boundaries entry describes the neighbor by its job and hands back to the Front Door.
- A skill links only to its own Skill Domain and to the Front Doors of lower Layers.
- No role line and no "You are…" in the body.

## Definition of done

The full skill in the template, whose Definition of done agrees with the deliverable of its Skill Brief, with its references, its row if it is an Internal Skill, and any new Glossary entry, and with a clean `bun run skills check`. Then the report of step 12. Stop when the user has it.
