---
name: planning-record-decision
description: Records an ADR. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: an ADR for a trade-off that is hard to reverse
  version: 0.6.0
  status: active
  requires: lucid:git lucid:workspace
---
## North star

A reader who was not there learns what was chosen, why, and what it costs, and does not reopen the decision by accident.

## Moves

Input: a decision that is made, with what the user knows of why.

1. Check the input. If the decision is not made yet, or several decisions are still open, say so and stop: the Front Door routes the request. Done when the input is a decision that is made.
2. Test whether it needs an ADR. It does when all three hold: it is hard to reverse, a future reader would find it surprising without its context, and it chose one real option over another. If one test fails, say which one, suggest a code comment or a commit message instead, and stop. Done when all three tests pass.
3. Find the project's ADR folder, such as `docs/adr/`, and read two ADRs to learn its form and numbering. If there is none, ask the user where ADRs go, and offer `docs/adr/` with the form below. Done when you know the folder, the form and the next number.
4. Collect the parts: the decision, the context that forced it, the options it rejected with the reason for each, and the consequences, good and bad. Ask the user for any part the input lacks. Done when each part is known.
5. Settle the checkout as [the worktree reference](references/worktrees.md) says, and make a new worktree now if one is needed. Write the ADR there, as the next number in its ADR folder. Without a project form, use this one:
   - A title that states the decision as a sentence.
   - One paragraph with the context and the decision.
   - `## Considered Options`: each rejected option, with why it lost.
   - `## Consequences`: what follows, the costs included.

   Commit as the worktree reference says, through `lucid:git`. Done when the file exists in the project's form, and the commit is settled.
6. Report the full path, the branch, the decision, and the documents that should link to the ADR. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the report is given, and an answer, if any, is carried out.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.
- Write an ADR only when all three tests hold: hard to reverse, surprising without its context, and one real option chosen over another.
- Change the documents that should link to the ADR only when the user asks.

## Definition of done

An ADR for a trade-off that is hard to reverse, as the next number in the project's folder and in its form; or the test that failed, with a code comment or a commit message suggested instead. Stop when the report is given.
