---
name: ask
description: Lucid concierge that points each request to the Front Doors that fit it, and starts none of them. Use when the user asks which skill to use or which one fits, what Lucid can do, or where to start.
argument-hint: "[what you want to do]"
metadata:
  task-type: judgment
  deliverable: the result of the ask skill that fits the request
  version: 0.2.0
  status: active
  requires: lucid:ask-suggest-skills
---
## North star

The user knows which skill to start, why it fits, and what to type.

## Moves

Input: a task, goal or question, and the wish to know which skill fits. If the user wants it done instead, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| a task, goal or question, and the user wants to know which skill fits | `lucid:ask-suggest-skills` | one to three Front Doors, each with why it fits and the command that starts it |

1. Match the request to the row. If the user asks to have the task done rather than to be pointed to a skill, say that this Skill Domain only suggests skills, and stop. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: give the user the suggestions as the skill returned them, best fit first. Done when the user has them.

## Invariants

- This Front Door routes each request to the ask skill that does the work, and composes its result. It suggests skills and starts none of them.

## Definition of done

The user holds one to three Front Doors, best fit first, each with why it fits and the command that starts it, or knows that none fits. Stop when they are given or the request is declined.

## Boundaries

- Doing the task is not this Skill Domain's work: it only suggests.
- Showing everything that Lucid holds, or how its parts connect, is not either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
