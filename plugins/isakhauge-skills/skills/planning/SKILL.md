---
name: planning
description: Routes work that turns goals into decisions to the planning skill that does it. Use when a goal needs a map of its decisions, when a plan needs tickets, or when a decision needs weighing or a record.
disable-model-invocation: true
argument-hint: "[what you want to plan or decide]"
metadata:
  domain: planning
  task-type: judgment
  deliverable: routing only
  version: 0.1.0
  status: active
  requires: isakhauge-skills:planning-chart-map isakhauge-skills:planning-slice-plan isakhauge-skills:planning-weigh-options isakhauge-skills:planning-record-decision
---
This Front Door routes only. Match the user's situation to one row, name that skill with its slash command and the input it needs, and stop. The named skill does the work.

| Situation | Skill |
|---|---|
| a goal that needs several decisions before anyone can build it | `/isakhauge-skills:planning-chart-map` |
| an approved plan that needs to become tickets | `/isakhauge-skills:planning-slice-plan` |
| one decision between options | `/isakhauge-skills:planning-weigh-options` |
| a decision that is made, hard to reverse, and needs a record | `/isakhauge-skills:planning-record-decision` |

If two rows fit, name both and ask which one the user means. If no row fits, say that the planning Domain does not cover the request.
