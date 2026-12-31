---
name: dream
description: Moonshot catalyst that stretches what seems possible, and ends in one goal with a finish line. Use when the user has no goal, wants ideas for one, or has one with no finish line.
argument-hint: "[a topic, or nothing]"
metadata:
  task-type: judgment
  deliverable: the result of the dream skill that fits the request
  version: 0.1.2
  status: active
  requires: lucid:dream-elicit-goal
---
## North star

The user leaves with one goal they chose, and knows what would have to be true to reach it.

## Moves

Input: a topic, or nothing, from a user who wants a goal. If the user has a goal, no row fits.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a topic or no topic, and the user wants a goal worth pursuing | `lucid:dream-elicit-goal` | one saved goal, the goals rejected, what must be true for each, and an offer to start an expedition | an expedition that starts from the saved goal |

1. Match the request to the row. If the user already has a goal and wants to pursue or plan it, or asks one question that sources can answer, no row fits: say in one line that this command finds a goal for a user who has none. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when the row fits, or none does and the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the reply holds the picked goal, the rejected goals, the conditions for each and the path of the saved file, and that it ends with the row's next step as an offer. If a part is missing, say which. Done when the user has the result.

## Invariants

- This Front Door only routes and composes. It elicits nothing itself.

## Definition of done

The user holds the picked goal, the rejected ones, the conditions for each and the path of the saved file, and the reply ends with the next step as an offer. Stop when they are given or the request is settled.

## Boundaries

- Going after a goal that is already picked is not dreaming: a dream ends with the pick.
- Planning how to reach a goal is not either.
- These fit no row: do as Match says.
