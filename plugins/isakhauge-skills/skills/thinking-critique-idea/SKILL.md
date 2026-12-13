---
name: thinking-critique-idea
description: Critiques an idea by its weakest points, hidden assumptions and strongest counter-argument.
disable-model-invocation: true
argument-hint: "[the idea, or a file that holds it]"
metadata:
  domain: thinking
  task-type: judgment
  deliverable: the weakest points, hidden assumptions and the strongest counter-argument
  version: 0.1.0
  status: active
---
Input: an idea, a proposal or a design, as text or as a file.

1. Classify the input. If the person's intent is still unclear and needs drawing out, name `inquiry-grill-plan` and stop. If the input is a plan with steps and the user asks how it could fail, name `thinking-premortem-plan` and stop. If the user must choose between options, name `planning-weigh-options` and stop. Done when the input is one idea to judge.
2. Read the idea and every file it names. State it back in two sentences: what it claims, and what it is for. Done when the statement holds the claim and the goal.
3. List the hidden assumptions: each thing that must be true for the idea to work and that the idea does not say. Mark each one as checked, with its evidence, or as unchecked. Done when at least three assumptions are listed, or you say why there are fewer.
4. Find the weakest points: where the idea fails first, costs the most, or rests on an unchecked assumption. Rank them by impact, and give each one a reason in one line. Done when at most five points are ranked.
5. Build the strongest counter-argument. Argue against the idea as a well-informed opponent would, from the best evidence, and not against a weak version of it. Done when one paragraph states the counter-argument.
6. Report the statement, the assumptions, the ranked weak points and the counter-argument. Add what would test or repair the weakest point. Do not rewrite the idea, and do not decide for the user. Done when the reply holds the four parts.
