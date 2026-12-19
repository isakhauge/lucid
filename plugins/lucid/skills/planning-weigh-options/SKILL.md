---
name: planning-weigh-options
description: Weighs options by criteria, recommends one. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: options compared against stated criteria, ending in one recommendation
  version: 0.2.0
  status: active
  purpose: preference
---
Input: a decision to make, with the options the user sees.

1. Check the input. If the decision is already made, or several decisions are open, say so and stop: the Front Door routes the request. Done when the input is one decision to make.
2. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says, and state the decision as one question. Done when the question names what is chosen and for what.
3. Set the criteria. Take them from the user, or propose them from the context. Mark each one as a must-have or as a weighted preference, and ask the user to confirm the set once. Done when the user confirms the criteria.
4. Complete the options. Add any obvious option the user left out, and "do nothing" when it is real. Drop each option that fails a must-have, and say which one. Done when every remaining option meets every must-have.
5. Compare the options in a table: one row for each option, one column for each criterion. Give each cell a short verdict with its evidence or source, and mark each guess. Done when every cell is filled.
6. Recommend one option. Name the trade-off it accepts, and the facts that would change the recommendation. Done when one option is recommended, and the reply holds the question, the criteria, the table and the recommendation.
7. If the decision is hard to reverse, end by saying that it can be recorded as an ADR once it is made. Done when the ADR line is added, or the decision is easy to reverse.
