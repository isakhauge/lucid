---
name: planning
description: Wayfinder that charts the route to a goal as settled decisions, maps, tickets and ADRs. Use when a plan needs questioning or tickets, a goal needs decisions mapped or settled, a choice between options needs weighing, or a decision already made needs a record.
argument-hint: "[such as: turn plan.md into tickets]"
metadata:
  task-type: judgment
  deliverable: the result of the planning skill that fits the request
  version: 0.5.0
  status: active
  requires: lucid:planning-grill-plan lucid:planning-chart-map lucid:planning-resolve-ticket lucid:planning-slice-plan lucid:planning-weigh-options lucid:planning-record-decision lucid:workspace
---
## North star

The user gets the one decision result they asked for, and can act on it.

## Moves

Input: a goal, a plan or a decision. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| a plan, idea or design the user wants to be questioned on until settled, or an exploration that ended | `lucid:planning-grill-plan` | the summary the user confirmed |
| a goal or plan with several decisions still open, also when the user asks to slice it anyway | `lucid:planning-chart-map` | a map of decision tickets in order, with the fog left open |
| a saved decision map whose next ticket should be settled | `lucid:planning-resolve-ticket` | one closed decision, the updated map and the tickets that are ready |
| an approved plan, with every decision made, that needs to become tickets | `lucid:planning-slice-plan` | tickets in order, each with a "Done when" checkable on its own, and the checkout to build it in |
| one decision between options | `lucid:planning-weigh-options` | a comparison table and one recommendation |
| a decision that is made and needs a record | `lucid:planning-record-decision` | the ADR's path, or why the decision needs no ADR |

1. Match the request to one row. If two rows fit, ask which result they want first. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row is chosen, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the request as its input. Done when it reaches its own end.
3. Compose: check the result against what the row expects, then give it to the user. If the skill stopped because another row or none fits, go back to step 1, once; then ask which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Follow [the phase rule](references/phases.md) as Plan, and open each reply with its status line.
- This Front Door only routes and composes. It does no planning itself.

## Definition of done

The user holds the row's result, or the request is settled. Stop then.

## Boundaries

- Finding where a plan is weak, with nothing to settle, is not planning: its output is insight.
- Asking a person for facts they already hold is not planning. Questioning them on a plan is.
- Finding out what is true for a goal is not planning: its output is facts.
- Filing, claiming and closing Tickets is not planning. Deciding what the Tickets are is.
- These fit no row: do as Match says.
