---
name: ask
description: "Lucid concierge that points each request to the Front Doors that fit it, and starts none of them. Use when the user asks which skill to use or which one fits, what Lucid can do, or where to start."
---

## North star

The user knows which skill to start, why it fits, and how to ask for it.

## Moves

Input: a task, goal or question, and the wish to know which skill fits. If the user wants it done, the answer is the request that does it.

| Situation | Delegate to | Expect back |
|---|---|---|
| a task, goal or question, and the user wants to know which skill fits, or wants it done | [ask-suggest-skills](references/ask-suggest-skills.md) | one to three Front Doors, each with why it fits and the request that starts it |

1. Match the request to the row. If the user asks to have the task done, say in one line that this skill only suggests, and go on: the reply still gives the request that does it. Done when the row fits, or the user is told.
2. Delegate: read the file in the row's link and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: give the user the suggestions as the skill returned them, best fit first. Done when the user has them.

## Invariants

- This Front Door only routes and composes. It suggests skills and starts none of them.

## Definition of done

The user holds one to three Front Doors, best fit first, each with why it fits and the request that starts it, or knows that none fits. Stop when they are given.

## Boundaries

- Doing the task, or showing what Lucid holds and how its parts connect, is not this skill's work: suggest the request that does it.
