---
name: inquiry
description: Routes work that finds knowledge, by asking or by searching, to the inquiry skill that does it. Use when a plan needs questioning, when a question needs sources, or when code or a bug needs explaining.
disable-model-invocation: true
argument-hint: "[what you want to find out]"
metadata:
  domain: inquiry
  task-type: judgment
  deliverable: routing only
  version: 0.1.0
  status: active
  requires: isakhauge-skills:inquiry-grill-plan isakhauge-skills:inquiry-research-question isakhauge-skills:inquiry-explore-codebase isakhauge-skills:inquiry-diagnose-bug
---
This Front Door routes only. Match the user's situation to one row, name that skill with its slash command and the input it needs, and stop. The named skill does the work.

| Situation | Skill |
|---|---|
| a plan, idea or design that is not yet a shared understanding | `/isakhauge-skills:inquiry-grill-plan` |
| a question whose answer lies in docs, standards, papers or data | `/isakhauge-skills:inquiry-research-question` |
| code whose workings the user needs to understand | `/isakhauge-skills:inquiry-explore-codebase` |
| something broken, and the user needs the cause | `/isakhauge-skills:inquiry-diagnose-bug` |

If two rows fit, name both and ask which one the user means. If no row fits, say that the inquiry Domain does not cover the request.
