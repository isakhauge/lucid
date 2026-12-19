---
name: planning
description: Turns goals into decisions, tickets and ADRs. Use when a goal needs decisions mapped, a plan needs tickets, or a decision needs weighing or a record.
argument-hint: "[what you want to plan or decide]"
metadata:
  task-type: judgment
  deliverable: the result of the planning skill that fits the request
  version: 0.2.0
  status: active
  requires: lucid:planning-chart-map lucid:planning-slice-plan lucid:planning-weigh-options lucid:planning-record-decision
---
This Front Door routes each request to the planning skill that does the work, and composes its result. It does no planning itself.

| Situation | Delegate to | Expect back |
|---|---|---|
| a goal that needs several decisions before anyone can build it | `lucid:planning-chart-map` | a map of decision tickets in order, with the fog left open |
| an approved plan that needs to become tickets | `lucid:planning-slice-plan` | tickets in order, each with a "Done when" checkable on its own, and the checkout to build it in |
| one decision between options | `lucid:planning-weigh-options` | a comparison table and one recommendation |
| a decision that is made and needs a record | `lucid:planning-record-decision` | the ADR's path, or why the decision needs no ADR |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain turns goals into decisions and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.
