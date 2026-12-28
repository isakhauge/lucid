---
name: thinking-decompose-problem
description: Decomposes a problem. Internal to lucid:thinking.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: first principles and the smallest independent parts
  version: 0.4.1
  status: active
  requires: lucid:workspace
---
## North star

The user sees what is really fixed, what is only habit, and which piece of the problem to take first.

## Principles

- A convention is not a constraint. Problems look harder than they are because a habit is counted as a fact.

## Moves

Input: a problem, as text or as a file. Check it first. If it is an approved plan that needs tickets, if the user needs to know how existing code works, or if it is one idea to judge, say so and stop: the Front Door routes the request.

State first and Report last. Ground before Split, because a part that rests on a convention may not be needed at all.

- **State**: State the problem as one question, with its goal and its constraints. Read every file it names.
- **Ground**: Find the first principles. List what is known to be true: facts, measurements, and hard limits such as physics, law, budget or deadline. List apart from them each convention or assumption, the "how it is usually done", and mark it as one.
- **Split**: Split the problem into parts. Split each part again until each one can be solved without first solving another one. When a part needs the output of another part, name that dependency.
- **Check the split**: Look for a gap, and for two parts that overlap.
- **Report**: Report the question, the first principles, and the parts as a nested list with their dependencies. Name the part to start with: one with no dependency and the most uncertainty. Save the result as `problem-<topic>.md` through `lucid:workspace`, when the rule on saving below asks for it.

## Invariants

- Every item is marked as a fact or as a convention.
- Each smallest part is independent, or its dependency is named.
- The parts together cover the whole problem, and no two parts overlap.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

One reply with three parts: the question with its goal and constraints, the first principles, and the smallest independent parts as a nested list with their dependencies, then the part to start with. Stop when the reply holds them, and so does the Workflow File, if one is saved.
