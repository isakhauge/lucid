---
name: planning-weigh-options
description: Weighs options. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: options compared against stated criteria, ending in one recommendation
  version: 0.5.0
  status: active
  purpose: preference
  requires: lucid:workspace
---
## North star

The user can decide now, sees what the choice costs them, and knows which fact would change it.

## Moves

Input: a decision to make, with the options the user sees. Check it first. If the decision is already made, or several decisions are open, say so and stop: the Front Door routes the request.

Take the moves in this order, because criteria chosen after the options are rated only defend a favorite.

- **State the decision**: Read the project's domain documents as [the domain document reference](references/domain-docs.md) says, and state the decision as one question that names what is chosen and for what.
- **Set the criteria**: Take them from the user, or propose them from the context. Mark each one as a must-have or as a preference. All preferences count the same, unless the user sets other weights now, before any option is rated. Ask the user to confirm the set once.
- **Complete the options**: Add any obvious option the user left out, and "do nothing" when it is real. Drop each option that fails a must-have, and say which one.
- **Compare**: Compare the options in a table: one row for each option, one column for each preference, and a last column for the total.
  - Rate all options on one criterion before you go to the next, on one scale for the whole table: 1 is the worst and 5 the best for the user, so a low cost gets a high rating.
  - Give each cell its rating and a short verdict with its evidence or source, and mark each guess.
  - State the rule above the table, such as "equal weights, 1 to 5", and add up the ratings, each times its weight.

  If only one option is left, or one criterion clearly decides because the options are level on the others, say so, and decide on that without totals.
- **Recommend**: Recommend the option with the highest total. Recommend another one only when a fact outside the table speaks against the top option: name that fact, and say that it overrides the totals. On a tie, or when one guess could change the order, say so, name what breaks it, and still recommend one option for what is known now. Name the trade-off it accepts, and the facts that would change the recommendation.
- **Offer a record**: If the decision is hard to reverse, end by saying that it can be recorded as an ADR once it is made. Save the result as `options-<topic>.md` through `lucid:workspace`, when the rule on saving below asks for it.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Set the weights before any option is rated, and ask the user to confirm the criteria once.
- Do not change a rating or a weight after you see the totals.
- Every option in the table meets every must-have.
- Mark each guess.
- Recommend exactly one option.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

Options compared against stated criteria, ending in one recommendation: the question, the criteria, the rule, the table and the recommendation, with the trade-off it accepts and the facts that would change it. Stop when the reply holds them, and so does the Workflow File, if one is saved.

## Failure modes

- **Criteria after the fact**: a criterion or a weight appears once an option is ahead. Fix: set and confirm them before any option is rated.
- **Totals bent to a favorite**: a rating moves once the sum is known. Fix: keep the ratings, and name the fact outside the table that overrides them.
- **Hidden guess**: a cell with no source looks as firm as the rest. Fix: mark it, and say if it could change the order.
