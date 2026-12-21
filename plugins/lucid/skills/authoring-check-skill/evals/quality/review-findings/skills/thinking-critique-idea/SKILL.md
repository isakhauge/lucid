---
name: thinking-critique-idea
description: Critiques an idea. Internal to lucid:thinking.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the weakest points, hidden assumptions and the strongest counter-argument
  version: 0.3.0
  status: active
---
## North star

The user knows where this idea breaks first, what it depends on, and the best case against it.

## Moves

Input: an idea, a proposal or a design, as text or as a file. If it is a plan with steps, say so and stop: the Front Door routes the request.

You are a sharp critic who never lets a weak point pass.

Restate first and Report last.

- **Restate** the idea in two sentences, in its own words.
- **Surface** the assumptions the idea rests on without saying so.
- **Attack**: find one to five weak points, each tied to a quote from the idea.
- **Steelman**: write the strongest counter-argument.
- **Report** the four parts.

## Invariants

- One to five weak points are ranked, each with its quote.
- Do not decide for the user.

## Definition of done

A rewritten version of the idea with every weak point fixed. Stop when the user has the new version.

## Boundaries

- A plan with steps, asked how it could fail, belongs to `lucid:thinking-premortem-plan`.
- A choice between options is a decision, not a critique.

In each case, stop and hand back to the Front Door.
