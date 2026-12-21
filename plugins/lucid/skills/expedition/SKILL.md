---
name: expedition
description: Pursues a goal over several legs. Use when the user wants an expedition toward a goal, choosing each next question themselves.
argument-hint: "[the goal to pursue]"
metadata:
  task-type: judgment
  deliverable: the result of the expedition skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:expedition-pursue-goal
---
This Front Door routes each request to the expedition skill that does the work, and composes its result. It pursues nothing itself.

| Situation | Delegate to | Expect back |
|---|---|---|
| a goal to pursue over several legs, new or saved, or a pick of the next question | `lucid:expedition-pursue-goal` | the findings of one leg, and candidates for the next question with one recommended |

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Match the request to the row. If it is one question with no goal behind it, or if the user has no goal yet, say that this Skill Domain pursues a goal that is chosen, and stop. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the reply holds the findings and the candidates, and that the log is saved. If a part is missing, say which. Done when the user has the result.
