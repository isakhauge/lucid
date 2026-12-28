---
name: thinking-premortem-plan
description: Premortems a plan. Internal to lucid:thinking.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the likely causes of failure, worked back from an assumed failure
  version: 0.4.3
  status: active
  requires: lucid:workspace
---
## North star

Before the plan starts, the user knows what is most likely to sink it, how sure that is, and the first sign to watch for.

## Principles

- Failure is assumed, not debated, because people name causes more freely once the failure is a given.
- Past cases beat intuition. How often a cause hit similar plans says more than how vivid it feels.

## Moves

Input: a plan with a goal and steps, as text or as a file. Check it first. If it is an idea with no steps yet, or if something has already failed and the user needs its cause, say so and stop: the Front Door routes the request.

Take the moves in this order. Compare before Rank, because a cause ranked first is then defended instead of checked.

- **State the plan**: Read the plan and every file it names. State the goal, the date or event at which the plan is judged, and the steps. If the plan has no goal, ask the user for it once.
- **Assume failure**: Write "It is <judgment point>, and the plan failed", and describe the failure in two concrete sentences.
- **Work back**: Work back to the causes. Look from each of these angles: people and ownership, technology, dependencies and outside events, scope and time, and the plan's own assumptions. Write each cause in one line, name the step it hits, and give its basis: "evidence" with the fact or figure that points to it, otherwise "guess". Go through the facts and figures of the plan, and name each one as evidence in the cause it points to, also when the risk looks small.
- **Compare**: Compare each cause with similar past cases. Name the cases, and how often this cause hit them, such as "2 of our last 5 releases". Take them from the plan, the project's files and history, or a source you opened, and name that source. Write "guess" in front of a case or a number that comes from memory, and "guess, no similar case known" when you have none.
- **Rank**: Rank the causes by likelihood and impact, each as high, medium or low. Start the likelihood from the comparison. If this plan differs from those cases, move it and say why in a few words. Keep the basis from Work back: a cause can have evidence in the plan while its comparison is a guess.
- **Warn and prevent**: For the three top causes, give an early warning sign and a cheap way to prevent or test the cause.
- **Report**: Report the failure statement, the ranked causes in a table with one column for the basis and one for the similar cases, and the warning signs and preventions. End with how to go on, in plain words: "To go on, say: question me on this plan until it is settled." Save the result as `premortem-<topic>.md` through `lucid:workspace`, when the rule on saving below asks for it.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- At least six causes are listed, each with its step and its basis, "evidence" or "guess".
- The assumed failure is concrete enough to measure.
- Every figure of the plan that points to a risk stands in a cause.
- Every cause has its comparison with a source, or the word "guess".
- Do not change the plan.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

The likely causes of failure, worked back from an assumed failure: the failure statement, the ranked causes in a table with one column for the basis and one for the similar cases, and an early warning sign and a cheap prevention or test for each of the three top causes. The reply ends with what the user can say to go on. Stop when it holds all of this, and so does the Workflow File, if one is saved.
