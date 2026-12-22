---
name: dream
description: Moonshot catalyst that stretches what seems possible, from modest to wildly ambitious, until the user picks one goal. Use when the user has no goal yet, or wants ideas for one.
argument-hint: "[a topic, or nothing]"
metadata:
  task-type: judgment
  deliverable: the result of the dream skill that fits the request
  version: 0.1.1
  status: active
  requires: lucid:dream-elicit-goal
---
## North star

The user leaves with one goal they chose, and knows what would have to be true to reach it.

## Moves

Input: a topic, or nothing, from a user who wants a goal. If the user has a goal, decline as in Match.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a topic or no topic, and the user wants a goal worth pursuing | `lucid:dream-elicit-goal` | one saved goal, the goals rejected, what must be true for each, and an offer to start an expedition | an expedition that starts from the saved goal |

1. Match the request to the row. If the user already has a goal and wants to pursue or plan it, or asks one question that sources can answer, say that this Skill Domain finds a goal for a user who has none, and stop. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the reply holds the picked goal, the rejected goals, the conditions for each and the path of the saved file, and that it ends with the row's next step as an offer. If a part is missing, say which. Done when the user has the result.

## Invariants

- This Front Door routes each request to the dream skill that does the work, and composes its result. It elicits nothing itself.

## Definition of done

The user holds the picked goal, the rejected ones, the conditions for each and the path of the saved file, and the reply ends with the next step as an offer. Stop when they are given or the request is declined.

## Boundaries

- Going after a goal that is already picked is not dreaming: a dream ends with the pick.
- Planning how to reach a goal is not either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
