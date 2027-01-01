---
name: planning
description: "Wayfinder that charts the route to a goal as settled decisions, maps, tickets and ADRs. Use when a plan needs questioning or tickets, a goal needs decisions mapped or settled, a choice between options needs weighing, or a decision already made needs a record."
---

## North star

The user gets the one decision result they asked for, and can act on it.

## Moves

Input: a goal, a plan or a decision. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| a plan, idea or design the user wants to be questioned on until settled, or an exploration that ended | [planning-grill-plan](references/planning-grill-plan.md) | the summary the user confirmed |
| a goal or plan with several decisions still open, also when the user asks to slice it anyway | [planning-chart-map](references/planning-chart-map.md) | a map of decision tickets in order, with the fog left open |
| a saved decision map whose next tickets should be settled | [planning-resolve-ticket](references/planning-resolve-ticket.md) | up to four closed decisions, the updated map and the ready tickets |
| an approved plan, with every decision made, that needs to become tickets | [planning-slice-plan](references/planning-slice-plan.md) | tickets in order, each with a "Done when" checkable on its own, and its branch |
| one decision between options | [planning-weigh-options](references/planning-weigh-options.md) | a comparison table and one recommendation |
| a decision that is made and needs a record | [planning-record-decision](references/planning-record-decision.md) | the ADR's path, or why the decision needs no ADR |

1. Match the request to one row. If two rows fit, ask which result they want first. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when one row is chosen, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. Done when it reaches its own end.
3. Compose: check the result against what the row expects, then give it to the user. If the skill stopped because another row or none fits, go back to step 1, once; then ask which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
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
