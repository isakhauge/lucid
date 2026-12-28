---
name: expedition
description: Basecamp-to-summit expedition that pursues one goal stage by stage, and ends each stage with findings and candidates for the next question. Use when the user wants an expedition toward a goal, choosing each next question themselves.
argument-hint: "[a goal, such as: halve the food we throw away]"
metadata:
  task-type: judgment
  deliverable: the result of the expedition skill that fits the request
  version: 0.2.0
  status: active
  requires: lucid:expedition-pursue-goal
---
## North star

The user is one stage closer to their goal, and the next question is theirs to pick.

## Moves

Input: a goal to pursue, a pick of the next question, or an expedition to pause or finish. If it is neither, no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| a goal to pursue over several stages, new or saved, a pick of the next question, or an expedition to pause or finish | `lucid:expedition-pursue-goal` | the findings of one stage, and candidates for the next question with one recommended; or the closing summary |

1. Match the request to the row. If it is one question with no goal behind it, or if the user has no goal yet, no row fits: say in one line that this command pursues a goal that is chosen. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when the row fits, or none does and the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the reply holds what the row expects back, and that the log is saved. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. It pursues nothing itself.

## Definition of done

The user holds the findings of one stage and the candidates for the next question, with one recommended, and the log is saved. Stop when they are given or the request is settled.

## Boundaries

- Finding a goal for a user who has none is not an expedition: it starts from a goal already picked.
- Answering one question and stopping there is not one either.
- Settling the decisions toward a goal is not one: its output is decisions, and here it is findings.
- These fit no row: do as Match says.
