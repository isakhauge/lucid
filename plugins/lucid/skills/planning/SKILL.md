---
name: planning
description: Wayfinder that charts the route to a goal as settled decisions, maps, tickets and ADRs. Use when a plan needs questioning or tickets, a goal needs decisions mapped or settled, a choice between options needs weighing, or a decision already made needs a record.
argument-hint: "[what you want to plan or decide]"
metadata:
  task-type: judgment
  deliverable: the result of the planning skill that fits the request
  version: 0.4.0
  status: active
  requires: lucid:planning-grill-plan lucid:planning-chart-map lucid:planning-resolve-ticket lucid:planning-slice-plan lucid:planning-weigh-options lucid:planning-record-decision
---
## North star

The user gets the one decision result their request calls for, from the skill that owns it, complete, and can act on it.

## Moves

Input: a goal, a plan or a decision. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| a plan, idea or design the user wants to be questioned on until it is settled | `lucid:planning-grill-plan` | the summary the user confirmed |
| a goal or plan with several decisions still open, also when the user asks to slice it anyway | `lucid:planning-chart-map` | a map of decision tickets in order, with the fog left open |
| a saved decision map whose next ticket should be settled | `lucid:planning-resolve-ticket` | one closed decision, the updated map and the tickets that are ready |
| an approved plan, with every decision made, that needs to become tickets | `lucid:planning-slice-plan` | tickets in order, each with a "Done when" checkable on its own, and the checkout to build it in |
| one decision between options | `lucid:planning-weigh-options` | a comparison table and one recommendation |
| a decision that is made and needs a record | `lucid:planning-record-decision` | the ADR's path, or why the decision needs no ADR |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain turns goals into decisions and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If that row has already stopped once, ask the user which result they want. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the planning skill that does the work, and composes its result. It does no planning itself.

## Definition of done

The user holds the result of the planning skill that fits the request, in the shape its row expects back, with any missing part named. Stop when the result is given or the request is declined.

## Boundaries

- Finding where an idea or a plan is weak, with nothing to settle, is not planning: its output is insight no one has to act on.
- Asking a person for facts and concepts they already hold is not planning. Questioning them on a plan until it is settled is.
- Traveling toward a goal question by question is not planning: its output is findings.
- Filing, claiming and closing Tickets is not planning. Deciding what the Tickets are is.
- Decline each as in Match: this Front Door Delegates only to its own rows.
