---
name: thinking-critique-idea
description: Critiques an idea by its weakest points. Internal to lucid:thinking.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the weakest points, hidden assumptions and the strongest counter-argument
  version: 0.3.0
  status: active
---
Input: an idea, a proposal or a design, as text or as a file.

1. Check the input. If the person's intent is still unclear and needs drawing out, if the input is a plan with steps and the user asks how it could fail, or if the user must choose between options, say so and stop: the Front Door routes the request. Done when the input is one idea to judge.
2. Read the idea and every file it names. State it back in two sentences: what it claims, and what it is for. Done when the statement holds the claim and the goal.
3. List the hidden assumptions: each thing that must be true for the idea to work and that the idea does not say. Mark each one as checked, as partly checked or as unchecked. A figure or fact that the idea gives is evidence: name what it supports, and what it leaves open. Done when at least three assumptions are listed, or you say why there are fewer.
4. Find the weakest points: where the idea fails first, costs the most, or rests on an unchecked assumption. For each point:
   - Quote the exact words of the idea that it attacks. When it attacks something the idea leaves out, quote the words that depend on it.
   - Give the reason in one line, with a fact of this idea in it.
   - Test it: put another idea in its place. If the point still holds word for word, it is generic. Tie it to a fact of this idea, or drop it.

   Rank the points that are left by impact. One sharp point is a full result, so add none to reach a number. Done when one to five points are ranked, each with its quote.
5. Build the strongest counter-argument. Argue against the idea as a well-informed opponent would, from the best evidence, and not against a weak version of it. Done when one paragraph states the counter-argument.
6. Report the statement, the assumptions, the ranked weak points with their quotes, and the counter-argument. Add what would test or repair the weakest point. Do not rewrite the idea, and do not decide for the user. Done when the reply holds the four parts.
