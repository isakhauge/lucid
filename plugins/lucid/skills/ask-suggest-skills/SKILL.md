---
name: ask-suggest-skills
description: Suggests Front Doors. Internal to lucid:ask.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the Front Doors that fit a request, each with why and how to start it
  version: 0.10.0
  status: active
  requires: lucid:authoring lucid:building lucid:dream lucid:expedition lucid:exploring lucid:git lucid:handoff lucid:inquiry lucid:inventory lucid:language lucid:planning lucid:thinking lucid:tracking lucid:workspace
---
## North star

The user can start the right skill at once, and never gets a skill suggested that does not cover their request.

## Moves

Input: a task, goal or question in the user's words. Check it first. If the user wants the task done rather than a skill named, say that this only suggests, and go on: the skill that does the task is the one to suggest.

Restate before Match, because a request names a task and the catalog is matched by outcome.

- **Read the catalog**: Read [the Front Door catalog](references/front-doors.md). It lists every other Front Door of the Plugin with its description.
- **Restate**: Restate the request in one sentence, as the outcome the user wants. If the request is too vague to match, ask one question about the outcome, and wait.
- **Match**: Match the outcome to the catalog. Keep each Front Door whose description covers it, at most three, best fit first. A request that spans steps, such as questioning a plan and then turning it into tickets, gets one Front Door per step, in order. For work toward a goal, take the first that has something to do: `lucid:dream` without a goal or a finish line, `lucid:exploring` when facts are missing, `lucid:planning` when choices are open, `lucid:building` when nothing is left to decide. A small, clear job goes straight to `lucid:building`: one sentence can say what will be different and how to check it. Never suggest an old name.
- **Deliver**: For each Front Door: its slash command with the input it needs (`/lucid:<name> <input>`), and one line on why it fits. If none fits, say that no Lucid skill covers the request.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Suggest at most three Front Doors, best fit first, or in step order when the request spans steps.
- Start none of them.
- Keep a Front Door only when its description covers the outcome.

## Definition of done

The Front Doors that fit a request, each with its slash command, the input it needs and one line on why it fits; or the statement that no Lucid skill covers the request. Stop when the reply holds it.
