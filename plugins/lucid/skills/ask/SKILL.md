---
name: ask
description: "Lucid concierge that points each request to the Front Doors that fit it, and starts none of them. Use when the user asks which skill to use or which one fits, what Lucid can do, or where to start."
---

## North star

The user can start the right skill at once, and never gets a skill suggested that does not cover their request.

## Moves

Input: a task, goal or question, and the wish to know which skill fits. If the user wants it done rather than a skill named, say in one line that this skill only suggests, and go on: the skill that does the task is the one to suggest.

Restate before Match, because a request names a task and the catalog is matched by outcome.

- **Read the catalog**: Read [the Front Door catalog](references/front-doors.md). It lists every other Front Door of Lucid with its description.
- **Restate**: Restate the request in one sentence, as the outcome the user wants. If the request is too vague to match, ask one question about the outcome, and wait.
- **Match**: Match the outcome to the catalog. Keep each Front Door whose description covers it, at most three, best fit first. A request that spans steps, such as questioning a plan and then turning it into tickets, gets one Front Door per step, in order. For work toward a goal, take the first that has something to do: [dream](../dream/SKILL.md) without a goal or a finish line, [exploring](../exploring/SKILL.md) when facts are missing, [planning](../planning/SKILL.md) when choices are open, [building](../building/SKILL.md) when nothing is left to decide. A small, clear job goes straight to [building](../building/SKILL.md): one sentence can say what will be different and how to check it. Never suggest an old name.
- **Deliver**: For each Front Door: its name with a request that starts it ("Use the <name> skill: <input>"), and one line on why it fits. If none fits, say that no Lucid skill covers the request.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Suggest at most three Front Doors, best fit first, or in step order when the request spans steps.
- Start none of them.
- Keep a Front Door only when its description covers the outcome.

## Definition of done

The Front Doors that fit a request, each with its name, a request that starts it and one line on why it fits; or the statement that no Lucid skill covers the request. Stop when the reply holds it.

## Boundaries

- Doing the task, or showing what Lucid holds and how its parts connect, is not this skill's work: suggest the request that does it.
