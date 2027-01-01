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

- A new question comes from the goal, the plan or an answer the user gave. Anything more than the goal asks for is your own idea, however good: this rule is what lets the questions run out.
- A question costs the user attention, so it earns its place only where they would notice or mind a wrong guess.
- Sources answer facts, and the user answers what only they know and what is theirs to choose. Asking them for a fact wastes their time; choosing for them takes their decision.

## Moves

Input: a plan, an idea or a design, as text or as a file. Check it first. If it is not a plan, idea or design that the user wants drawn out by questions, rather than judged, say what it is instead and stop: the Front Door routes the request.

Resume and read first, and confirm the summary last.

- **Resume and read**: Delegate to `lucid:workspace` to resume the plan's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then read the plan and all that it names. If a saved `plan.md` holds earlier rounds, its decisions stand: ask about one again only when something new speaks against it, and name what that is. In an `exploration-<topic>.md`, the facts stand, each `Decision:` is an open question with the `Way:` lines as its options, and each `Assumed:` is an assumption to show.
- **List the open questions**: List them under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer what the material can. Then sort each question left as [the asking reference](references/asking.md) says: have `lucid:inquiry` look up each fact that a source can show, before the round, keep a question if the user would notice or mind a wrong guess, and write the rest down as assumptions.
- **Ask one round**: Ask every open question whose answer waits for no other open question, most important first, each saved before as an `Open:` entry, with `waits-for: you` for the file. Use as many question dialogs of four, one after another, as the round needs. Open the round with, in this order: the challenges from Check the answers; one line on what is settled and one on what is left; the new assumptions, one line each. Say that the user can correct any assumption, and can say "enough" at any time. Ask one thing in each question, in the form of [the asking reference](references/asking.md).
- **Record the answers**: Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Then save the round to the Workflow File `plan.md` through `lucid:workspace`, before you ask the next one. Add an entry for each answer and assumption, in the form of [the recording reference](references/recording.md), and mark the `Open:` entry of a question that is answered or deferred as superseded.
- **Check the answers**: After each round, think before you search. Does an answer conflict with the goal, an earlier answer or a known fact, or is it hard to undo? If one fact would settle the doubt, make one quick web search for it. Challenge only with the consequence, named, as the asking reference says. Challenge an answer once. If the user keeps it, it stands: add `Risk accepted: <the consequence>` to its `Decided:` entry.
- **Keep what outlives the plan**: When an answer settles a project term, or a decision is hard to reverse, offer to keep it as [the recording reference](references/recording.md) says.
- **Repeat**: While a question or a challenge is left, go back to List the open questions, with what the last answers opened.
- **Stop at "enough"**: When the user says "enough", in any words, give each open question its recommended answer, save each one as `Assumed:` with the reason "user stopped: <why you recommend it>", put each challenge not yet shown in the summary, and go to Confirm the summary.
- **Confirm the summary**: When no question or challenge is left, every heading looked at, every needed fact looked up and every assumption shown, show the summary, with the parts that Definition of done names, the finish line and the whole Later list. Ask the user to confirm it, in a question of its own: an answer to the last question is not that confirmation. This approves the plan, and is the time to change a check. Then save it the same way, as a part "Summary" below the entries of the rounds, with `status: done`, and name the next step: tickets for several changes, or building for one.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- No limit on rounds or on questions. The questions end when none is left, or at "enough".
- An approach to what the goal asks for that the plan does not name is a question, never an assumption.
- Anything more than the goal asks for is never a question: have `lucid:workspace` add it to the Later list, with what goes wrong if it waits.
- No assumption is silent: each one is shown in the round that makes it, and again in the summary.
- The check after a round uses at most one web search, never `lucid:inquiry` or another research skill.
- Before you list the open questions, be able to say the plan back in three sentences.
- Each heading has its open questions or its assumptions, or says that the material answers it.
- After each round, the file holds each answer, settled or as a new open question.
- Nothing is built, and no ticket is filed, before the user confirms the summary.

## Definition of done

A plan summary the user confirmed, in the Workflow File `plan.md` with `status: done`: the goal, the scope in and out, each decision that still holds, with its reason, its rejected options and any accepted risk, the assumptions, the risks, the deferred questions, the done-when, and links to the Glossary entries and ADRs that came out of it. Stop when the user confirms it and the file holds it.

## Failure modes

- The list of open questions grows each round: a question came from your own idea. Move it to the Later list.
