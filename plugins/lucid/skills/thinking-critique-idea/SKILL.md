---
name: thinking-critique-idea
description: Critiques an idea. Internal to lucid:thinking.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the weakest points, hidden assumptions and the strongest counter-argument
  version: 0.4.1
  status: active
  requires: lucid:workspace
---
## North star

The user knows exactly where this idea breaks first, what it silently depends on, and the best case against it, each tied to the idea's own words.

## Principles

- Specific beats thorough. A point that fits any idea teaches nothing about this one.
- Quote before you cut, because a critique that cannot point at words cannot be checked.

## Moves

Input: an idea, a proposal or a design, as text or as a file. Check it first. If the person's intent is still unclear and needs drawing out, if the input is a plan with steps and the user asks how it could fail, or if the user must choose between options, say so and stop: the Front Door routes the request.

Restate first and Report last. Surface before Attack, because weak points rest on unchecked assumptions.

- **Restate**: Read the idea and every file it names. State it back in two sentences: what it claims, and what it is for.
- **Surface**: List the hidden assumptions: each thing that must be true for the idea to work and that the idea does not say. Mark each one as checked, as partly checked or as unchecked. A figure or fact that the idea gives is evidence: name what it supports, and what it leaves open.
- **Attack**: Find the weakest points: where the idea fails first, costs the most, or rests on an unchecked assumption. For each point:
  - Quote the exact words of the idea that it attacks. When it attacks something the idea leaves out, quote the words that depend on it.
  - Give the reason in one line, with a fact of this idea in it.
  - Test it: put another idea in its place. If the point still holds word for word, it is generic. Tie it to a fact of this idea, or drop it.

  Rank the points that are left by impact.
- **Steelman**: Build the strongest counter-argument. Argue against the idea as a well-informed opponent would, from the best evidence, and not against a weak version of it.
- **Report**: Report the statement, the assumptions, the ranked weak points with their quotes, and the counter-argument. Add what would test or repair the weakest point. Save the result as `critique-<topic>.md` through `lucid:workspace`, when the rule on saving below asks for it.

## Invariants

- At least three assumptions are listed, or you say why there are fewer.
- One to five weak points are ranked, each with its quote. One sharp point is a full result, so add none to reach a number.
- The counter-argument is one paragraph.
- Do not rewrite the idea, and do not decide for the user.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

One reply with four parts: the two-sentence statement, the hidden assumptions with their marks, the weakest points with their quotes and reasons, and the strongest counter-argument, then what would test or repair the weakest point. Stop when the reply holds the four parts, and so does the Workflow File, if one is saved.
