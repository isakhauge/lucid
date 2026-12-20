---
name: planning-weigh-options
description: Weighs options by criteria, recommends one. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: options compared against stated criteria, ending in one recommendation
  version: 0.3.0
  status: active
  purpose: preference
---
Input: a decision to make, with the options the user sees.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If the decision is already made, or several decisions are open, say so and stop: the Front Door routes the request. Done when the input is one decision to make.
2. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says, and state the decision as one question. Done when the question names what is chosen and for what.
3. Set the criteria. Take them from the user, or propose them from the context. Mark each one as a must-have or as a preference. All preferences count the same, unless the user sets other weights now, before any option is rated. Ask the user to confirm the set once. Done when the user confirms the criteria and their weights.
4. Complete the options. Add any obvious option the user left out, and "do nothing" when it is real. Drop each option that fails a must-have, and say which one. Done when every remaining option meets every must-have.
5. Compare the options in a table: one row for each option, one column for each preference, and a last column for the total.
   - Rate all options on one criterion before you go to the next, on one scale for the whole table: 1 is the worst and 5 the best for the user, so a low cost gets a high rating.
   - Give each cell its rating and a short verdict with its evidence or source, and mark each guess.
   - State the rule above the table, such as "equal weights, 1 to 5", and add up the ratings, each times its weight. Do not change a rating or a weight after you see the totals.

   If only one option is left, or one criterion clearly decides because the options are level on the others, say so, and decide on that without totals. Done when every cell is filled, and the totals are added up or not needed.
6. Recommend the option with the highest total. Recommend another one only when a fact outside the table speaks against the top option: name that fact, and say that it overrides the totals. On a tie, or when one guess could change the order, say so, name what breaks it, and still recommend one option for what is known now. Name the trade-off it accepts, and the facts that would change the recommendation. Done when one option is recommended, and the reply holds the question, the criteria, the rule, the table and the recommendation.
7. If the decision is hard to reverse, end by saying that it can be recorded as an ADR once it is made. Done when the ADR line is added, or the decision is easy to reverse.
