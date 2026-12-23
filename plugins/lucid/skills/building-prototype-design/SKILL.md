---
name: building-prototype-design
description: Prototypes a design. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a throwaway prototype that answers one design question, with the verdict
  version: 0.3.0
  status: active
  requires: lucid:git lucid:workspace lucid:tracking
---
## North star

The user has tried something real and can now decide the one question they could not settle by talking.

## Principles

- The answer is the product, and the prototype is waste. Whatever does not help the user judge is not worth building.

## Moves

Input: a design question that needs something to try or to look at. Check it first. If reading, a comparison or a conversation can answer it, or if the user wants the real feature, say so and stop: the Front Door routes the request.

Take the moves in this order.

- **Frame the question**: Delegate to `lucid:workspace` to resume the question's Mission if one is saved, and read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Write the question in one sentence, with what the user will be able to decide after trying the prototype.
- **Choose the form**: Choose the form by the question:
  - "Does this logic hold up?", about states, rules or data: one HTML file that opens with a double click, with no server and no install. It shows the whole state in the project's words, has one button for each action, and has a few guided cases: the normal one, an awkward one, and one that should be refused. Keep the logic in pure functions apart from the page, so that it can move to the real code.
  - "What should it look like?": three versions that differ in structure, not only in color, in the project's own components and styles. Put them in the page where the result would live, with a switch between them that shows only outside production.

  If both fit, take the one that the code around it suggests, and say so.
- **Build it**: Settle the checkout as [the worktree reference](references/worktrees.md) says, and make a new worktree now if one is needed. Build and run it there. Make it start with one command or a double click.
- **Let the user try it**: Give it to the user: its full path, how to start it, the question, and what to try first. Change it as they ask, within the same question. If they will come back with a verdict, go on with the next moves, and record the verdict as open.
- **Keep the answer**: Keep the answer, not the prototype. Save the question, the verdict and the reason to the Workflow File `prototype-<question>.md` through `lucid:workspace`. If a decision ticket asked the question, have `lucid:tracking` write the verdict under its "Result".
- **Clear up**: Ask whether to delete the prototype, or to keep it on a branch of its own outside the main line. This takes the place of the commit and the question that end the worktree reference: never offer to merge a prototype. To keep it, Delegate the commit on its branch to `lucid:git`. To delete it, delete the files you made. If its worktree was made for the prototype alone, have `lucid:git` remove that too, and `lucid:workspace` record it.
- **Report**: Report the verdict, where the prototype is, and which part of it, such as the pure functions, is worth moving to the real code.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Mark it as a prototype in its name and at the top.
- Keep state in memory, use no real data store, and add no dependency.
- Write no tests and no error handling beyond what it needs to run.
- Run it or open it once before you give it to the user.
- Leave the user's checkout as it is, unless they asked for edits there.
- Do what the user says about keeping or deleting it, and touch only files that you made.

## Definition of done

A throwaway prototype that answers one design question, with the verdict and its reason saved, or the verdict recorded as open, and no prototype code on the main line unless the user chose to leave it there. Stop when the report is given.
