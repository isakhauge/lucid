---
name: thinking
description: Reasons things through. Use when the user asks whether an idea is good or how a plan could go wrong, or wants a problem decomposed into first principles, or a concept explained to a newcomer.
argument-hint: "[what you want to reason about]"
metadata:
  task-type: judgment
  deliverable: the result of the thinking skill that fits the request
  version: 0.3.0
  status: active
  requires: lucid:thinking-critique-idea lucid:thinking-premortem-plan lucid:thinking-decompose-problem lucid:thinking-explain-concept
---
This Front Door routes each request to the thinking skill that does the work, and composes its result. It does no reasoning itself.

| Situation | Delegate to | Expect back |
|---|---|---|
| an idea whose weak points and hidden assumptions need finding | `lucid:thinking-critique-idea` | the ranked weak points, the hidden assumptions and the strongest counter-argument |
| a plan whose likely causes of failure need finding before it starts | `lucid:thinking-premortem-plan` | the ranked causes of failure, with warning signs and preventions |
| a problem that needs first principles and independent parts | `lucid:thinking-decompose-problem` | the first principles, the parts with their dependencies, and the part to start with |
| a concept that a newcomer needs explained | `lucid:thinking-explain-concept` | an explanation with each term defined before use |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain reasons about ideas, plans, problems and concepts and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.
