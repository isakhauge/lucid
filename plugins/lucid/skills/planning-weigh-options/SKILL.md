---
name: planning-weigh-options
description: Weighs options against stated criteria, and ends in one recommendation.
disable-model-invocation: true
argument-hint: "[the decision and its options]"
metadata:
  domain: planning
  task-type: judgment
  deliverable: options compared against stated criteria, ending in one recommendation
  version: 0.1.0
  status: active
  requires: isakhauge-skills:planning-record-decision
---
Input: a decision to make, with the options the user sees.

1. Classify the input. If the decision is made and needs a record, name `planning-record-decision` and stop. If several decisions are open, name `planning-chart-map` and stop. Done when the input is one decision to make.
2. State the decision as one question. Done when the question names what is chosen and for what.
3. Set the criteria. Take them from the user, or propose them from the context. Mark each one as a must-have or as a weighted preference, and ask the user to confirm the set once. Done when the user confirms the criteria.
4. Complete the options. Add any obvious option the user left out, and "do nothing" when it is real. Drop each option that fails a must-have, and say which one. Done when every remaining option meets every must-have.
5. Compare the options in a table: one row for each option, one column for each criterion. Give each cell a short verdict with its evidence or source, and mark each guess. Done when every cell is filled.
6. Recommend one option. Name the trade-off it accepts, and the facts that would change the recommendation. Done when one option is recommended.
7. If the decision is hard to reverse, end by naming the next skill: `/isakhauge-skills:planning-record-decision`, which records it as an ADR. Done when the reply holds the question, the criteria, the table and the recommendation.
