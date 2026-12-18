---
name: thinking
description: Routes reasoning work to the thinking skill that does it. Use when an idea needs critique, when a plan needs a premortem, when a problem needs taking apart, or when a newcomer needs a concept explained.
disable-model-invocation: true
argument-hint: "[what you want to reason about]"
metadata:
  domain: thinking
  task-type: judgment
  deliverable: routing only
  version: 0.1.0
  status: active
  requires: lucid:thinking-critique-idea lucid:thinking-premortem-plan lucid:thinking-decompose-problem lucid:thinking-explain-concept
---
This Front Door routes only. Match the user's situation to one row, name that skill with its slash command and the input it needs, and stop. The named skill does the work.

| Situation | Skill |
|---|---|
| an idea whose weak points and hidden assumptions need finding | `/lucid:thinking-critique-idea` |
| a plan whose likely causes of failure need finding before it starts | `/lucid:thinking-premortem-plan` |
| a problem that needs first principles and independent parts | `/lucid:thinking-decompose-problem` |
| a concept that a newcomer needs explained | `/lucid:thinking-explain-concept` |

If two rows fit, name both and ask which one the user means. If no row fits, say that the thinking Domain does not cover the request.
