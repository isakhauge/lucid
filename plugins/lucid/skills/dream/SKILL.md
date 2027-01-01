---
name: dream
description: Moonshot catalyst that stretches what seems possible, and ends in one goal with a finish line. Use when the user has no goal, wants ideas for one, or has one with no finish line.
argument-hint: "[a topic, a goal you have, or nothing]"
metadata:
  task-type: judgment
  deliverable: the result of the dream skill that fits the request
  version: 0.2.1
  status: active
  requires: lucid:dream-elicit-goal lucid:workspace
---
## North star

The user leaves with one goal they chose, and with the checks that tell when it is reached.

## Moves

Input: a topic, or nothing, from a user who wants a goal, or a goal without a finish line.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a topic or no topic, and the user wants a goal worth pursuing | `lucid:dream-elicit-goal` | one saved goal with its finish line, and the goals rejected | the next phase that has something to do |
| a goal that does not say when it is reached | `lucid:dream-elicit-goal` | the goal with its finish line | the same |

1. Match the request to one row. If the goal has a finish line already, or the user asks one question that sources can answer, no row fits: say in one line that this command settles a goal. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row fits, or none does and the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the reply holds what the row expects back and the path of the saved file, and that it ends with the next step as an offer. If a part is missing, say which. Done when the user has the result.

## Invariants

- Follow [the phase rule](references/phases.md) as Dream, and open each reply with its status line.
- This Front Door only routes and composes. It elicits nothing itself.

## Definition of done

The user holds the row's result and the path of the saved file, and the reply ends with the next step as an offer; or the request is settled. Stop then.

## Boundaries

- Finding out what is true for a goal is not dreaming: a dream ends when the finish line is agreed.
- Planning how to reach a goal is not either.
- These fit no row: do as Match says.
