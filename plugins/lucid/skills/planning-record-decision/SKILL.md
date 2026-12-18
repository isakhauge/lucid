---
name: planning-record-decision
description: Records a hard-to-reverse decision as an ADR. Only loaded when Delegated by lucid:planning; not for direct use.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: an ADR for a trade-off that is hard to reverse
  version: 0.2.0
  status: active
---
Input: a decision that is made, with what the user knows of why.

1. Check the input. If the decision is not made yet, or several decisions are still open, say so and stop: the Front Door routes the request. Done when the input is a decision that is made.
2. Test whether it needs an ADR. It does when all three hold: it is hard to reverse, a future reader would find it surprising without its context, and it chose one real option over another. If one test fails, say which one, suggest a code comment or a commit message instead, and stop. Done when all three tests pass.
3. Find the project's ADR folder, such as `docs/adr/`, and read two ADRs to learn its form and numbering. If there is none, ask the user where ADRs go, and offer `docs/adr/` with the form below. Done when you know the folder, the form and the next number.
4. Collect the parts: the decision, the context that forced it, the options it rejected with the reason for each, and the consequences, good and bad. Ask the user for any part the input lacks. Done when each part is known.
5. Write the ADR as the next number in that folder. Without a project form, use this one:
   - A title that states the decision as a sentence.
   - One paragraph with the context and the decision.
   - `## Considered Options`: each rejected option, with why it lost.
   - `## Consequences`: what follows, the costs included.

   Done when the file exists in the project's form.
6. Report the path, the decision, and the documents that should link to the ADR. Change those documents only when the user asks. Done when the report is given.
