---
name: planning-grill-plan
description: Grills a person on a plan. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a plan summary the user confirmed
  version: 0.6.0
  status: active
  requires: lucid:inquiry lucid:language lucid:planning-record-decision lucid:workspace
---
## North star

The user and the plan say the same thing, with every decision that would change the work made by the user and written down with its reason.

## Principles

- A question earns its place by what its answer would change, because each one costs the person attention. The rest are assumptions to show.
- The person decides, and you bring the options.

## Moves

Input: a plan, an idea or a design, as text or as a file. Check it first. If it is not a plan, idea or design that the user wants drawn out by questions, rather than judged, say what it is instead and stop: the Front Door routes the request.

Resume and read first, and confirm the summary last.

- **Resume and read**: Delegate to `lucid:workspace` to resume the plan's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then read the plan and all that it names. If a saved `plan.md` holds earlier rounds, its decisions stand: ask about one again only when something new speaks against it, and name what that is. In an `exploration-<topic>.md`, the facts stand, each `Decision:` is an open question with the `Way:` lines as its options, and each `Assumed:` is an assumption to show.
- **List the open questions**: List the open questions under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer every question you can from the material. A fact that a check or a decision depends on and the material lacks is a risk or an assumption only when it cannot be found: first have `lucid:inquiry` look it up, alone, before the round. Then test each question that needs the person:
  - Name two plausible answers, and what each would change in the work. Keep the question if the approach, the size or the order of the work would differ. If only a detail would differ that is quick to change later, such as a name, a label or a format, write down the likeliest answer as an assumption, with its reason. Do this also when the plan itself says that the detail is missing.
  - Take what the plan states at its word. Whether a stated goal, deadline or scope is firm, or which year a date is in, is an assumption too, unless something in the material speaks against it. What it leaves out of its scope stays out.
- **Ask one round**: Send at most four questions, most important first, each saved before as an `Open:` entry, with `waits-for: you` for the file. Hold a question that depends on another open one for a later round. Give each question this form, with one thing asked in it:

  ```markdown
  **<the question>**
  - Recommended: <an answer that the user can accept as it stands>. <Why, in one line.>
  - Or: <another answer>. <What it would change in the work.>
  ```

  Recommend a real answer, also when you have to guess: "keep deleted files for 30 days", not "decide how long to keep them".

  In a question dialog, the two lines become the options. Show the new assumptions before the questions, one line each, and say that the user can correct any of them. If no question is left, show them and go to Confirm the summary.
- **Record the answers**: Read the answers. Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Then save the round to the Workflow File `plan.md` through `lucid:workspace`, before you ask the next one. Add one entry for each answer and each assumption, under its heading, and mark the `Open:` entry of a question that is answered or deferred as superseded. End a `Decided:` from a decision ticket with its file, as in `(decisions/02-store.md)`:

  ```markdown
  - <YYYY-MM-DD>: Decided: <the decision>. Why: <the reason>. Rejected: <each other option>, because <why it lost>.
  - <YYYY-MM-DD>: Assumed: <the assumption>. Why: <the reason>.
  - <YYYY-MM-DD>: Open: <a question that is still to ask>
  - <YYYY-MM-DD>: Deferred: <the question>, until <the date or the trigger>.
  ```

  Name every option that the user saw and did not take. Give the user's own reason. If they gave none, write "no reason given", with the one that came with the option they took. When an answer changes an earlier decision or corrects an assumption, mark the old entry as superseded, as the rules for Workflow Files say, and add the new one.
- **Keep what outlives the plan**: These documents outlive `plan.md`:
  - When an answer settles what a project term means, or goes against the Glossary, offer to define it. If the user agrees, Delegate it to `lucid:language`.
  - When a decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer an ADR. If the user agrees, Delegate it to `lucid:planning-record-decision`.

  Offer each one once, in the next round, and save the answer with that round.
- **Repeat**: Go back to Ask one round until every heading is settled or the user defers it.
- **Confirm the summary**: Show the summary, with the parts that Definition of done names, the finish line and the whole Later list, and ask the user to confirm it: this approves the plan, and is the time to change a check. Then save it the same way, as a part "Summary" below the entries of the rounds, with `status: done`, and name the next step: tickets for several changes, or building for one.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- An approach that the plan does not name is never an assumption: it is a question.
- Before you list the open questions, be able to say the plan back in three sentences.
- Each heading has its open questions or its assumptions, or says that the material answers it.
- After each round, the file holds each answer, settled or as a new open question.

## Definition of done

A plan summary the user confirmed, in the Workflow File `plan.md` with `status: done`: the goal, the scope in and out, each decision that still holds, with its reason and its rejected options, the assumptions, the risks, the deferred questions, the done-when, and links to the Glossary entries and ADRs that came out of it. Stop when the user confirms it and the file holds it.
