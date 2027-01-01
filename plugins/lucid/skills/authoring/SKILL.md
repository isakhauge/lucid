---
name: authoring
description: "Skill foundry, from idea to retirement. Use when asked to scope, check, edit, improve, tighten, split, merge or retire a skill of Lucid, also by path, to write its body from a Skill Brief, to fix check findings, or when skills of Lucid overlap, go unused or made a mistake."
---

## North star

The user gets the one lifecycle step they asked for, complete, and knows the next one.

## Moves

Input: a new idea for Lucid, a Skill Brief, a skill of Lucid or the notes of mistakes. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a new idea for a skill | [authoring-scope-skill](references/authoring-scope-skill.md) | a Skill Brief, with its example requests | draft its body |
| a Skill Brief | [authoring-draft-skill](references/authoring-draft-skill.md) | the full skill, with a clean check | check the skill |
| a question whether a skill is good | [authoring-check-skill](references/authoring-check-skill.md) | a check report: findings, trial results and fix order | refine the skill from the report |
| a check report, feedback or a complaint about a skill, or the notes of mistakes (show, change, delete) | [authoring-refine-skill](references/authoring-refine-skill.md) | a revised skill, the reason to leave it, or the notes | check the skill again, if it changed |
| overlap or bloat: a split or merge trigger, or a full Front Door | [authoring-reshape-skills](references/authoring-reshape-skills.md) | the new set, with the old skills gone | check each new skill |
| a skill no longer needed | [authoring-retire-skill](references/authoring-retire-skill.md) | the skill removed, and its requests sent to a successor or to none | check the successor, if any |

1. Match the request to one row. If two rows fit, ask which result they want, in the rows' words. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when one row is chosen, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. Done when it reaches its own end.
3. Compose: check the result against what the row expects, and give it to the user. If the skill stopped because another row fits, go back to step 1 with it. If a part is missing, say which. Done when the user has the result.
4. Name the row's next step, as a request the user can make, such as "Use the authoring skill to check <name>". Done when the reply ends with it, or says that there is none.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. One request runs one step.

## Definition of done

The user holds the row's result and next step, or the request is settled. Stop then.

## Boundaries

- A skill that is not Lucid's is not this skill's work: no row fits.
- Mapping or listing skills, or doing a skill's own job, such as writing release notes, is not authoring: no row fits.
