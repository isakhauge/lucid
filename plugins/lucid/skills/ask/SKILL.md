---
name: ask
description: Suggests which Lucid skills fit a request. Use when the user asks which skill to use or which one fits, what Lucid can do, or where to start.
argument-hint: "[what you want to do]"
metadata:
  task-type: judgment
  deliverable: the result of the ask skill that fits the request
  version: 0.2.0
  status: active
  requires: lucid:ask-suggest-skills
---
This Front Door routes each request to the ask skill that does the work, and composes its result. It suggests skills and starts none of them.

| Situation | Delegate to | Expect back |
|---|---|---|
| a task, goal or question, and the user wants to know which skill fits | `lucid:ask-suggest-skills` | one to three Front Doors, each with why it fits and the command that starts it |

1. Match the request to the row. If the user asks to have the task done rather than to be pointed to a skill, say that this Skill Domain only suggests skills, and stop. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: give the user the suggestions as the skill returned them, best fit first. Done when the user has them.
