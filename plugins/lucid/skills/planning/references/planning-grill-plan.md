# planning-grill-plan

Grills a person on a plan.

## North star

The user and the plan say the same thing, with every decision that would change the work made by the user and written down with its reason.

## Principles

- A new question comes from the goal, the plan or an answer the user gave, because that is what lets the questions run out. Anything more than the goal asks for is your own idea, however good.
- A question costs the user attention, so it earns its place only where they would notice or mind a wrong guess.
- Sources answer facts, and the user answers what only they know and what is theirs to choose. Asking them for a fact wastes their time; choosing for them takes their decision.

## Moves

Input: a plan, an idea or a design, as text or as a file. Check it first. If it is not a plan, idea or design that the user wants drawn out by questions, rather than judged, say what it is instead and stop: the Front Door routes the request.

Resume and read first, and confirm the summary last.

- **Resume and read**: Delegate to [workspace](../../workspace/SKILL.md) to resume the plan's Mission if one is saved. Read the project's domain documents as [the domain document reference](domain-docs.md) says. Then read the plan and all that it names. If a saved `plan.md` holds earlier rounds, its decisions stand: ask about one again only when something new speaks against it, and name what that is. In an `exploration-<topic>.md`, the facts stand, each `Decision:` is an open question with the `Way:` lines as its options, and each `Assumed:` is an assumption to show.
- **List the open questions**: List them under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer what the material can. Take what the plan states at its word: whether a stated goal, deadline or scope is firm, or which year a date is in, is an assumption, unless something in the material speaks against it. What it leaves out of its scope stays out. Then sort each question left:
  - A fact that a source can show: have [inquiry](../../inquiry/SKILL.md) look it up, one question at a time, before the round.
  - A fact only the user knows, or a choice: name two plausible answers and what each would change. Keep the question if the user would notice or mind the wrong one, in what the work does, how it looks, or how it behaves in a special case. If nobody would mind, as with most names, labels and formats, write down the likeliest answer as an assumption, with its reason, also when the plan says that the detail is missing.
- **Ask one round**: Ask every open question whose answer waits for no other open question, most important first, each saved before as an `Open:` entry, with `waits-for: you` for the file. Use as many question dialogs of four, one after another, as the round needs. Open the round with the challenges from Check the answers, then one line on what is settled and one on what is left, then the new assumptions, one line each. Say that the user can correct any assumption, and can say "enough" at any time. Ask one thing in each question, in this form, whose two lines become the options of a dialog:

  ```markdown
  **<the question>**
  - Recommended: <an answer that the user can accept as it stands>. <Why, in one line.>
  - Or: <another answer>. <What it would change in the work.>
  ```

  Recommend a real answer, also when you have to guess: "keep deleted files for 30 days", not "decide how long to keep them". If no question is left, show the challenges and the assumptions alone.
- **Record the answers**: Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Then save the round to the Workflow File `plan.md` through [workspace](../../workspace/SKILL.md), before you ask the next one. Add one entry for each answer and each assumption, under its heading, and mark the `Open:` entry of a question that is answered or deferred as superseded. End a `Decided:` or an `Assumed:` from a decision ticket with its file, as in `(decisions/02-store.md)`:

  ```markdown
  - <YYYY-MM-DD>: Decided: <the decision>. Why: <the reason>. Rejected: <each other option>, because <why it lost>.
  - <YYYY-MM-DD>: Assumed: <the assumption>. Why: <the reason>.
  - <YYYY-MM-DD>: Open: <a question that is still to ask>
  - <YYYY-MM-DD>: Deferred: <the question>, until <the date or the trigger>.
  ```

  Name every option that the user saw and did not take. Give the user's own reason. If they gave none, write "no reason given", with the one that came with the option they took. When an answer changes an earlier decision or corrects an assumption, mark the old entry as superseded, as the rules for Workflow Files say, and add the new one.
- **Check the answers**: After each round, the last one too, look for an answer that conflicts with the goal, an earlier answer or a known fact, or that is hard to undo. If one fact would settle the doubt, make one quick web search for it, if available. If it takes more than that, say so, and let the user choose between an exploration of that one question and an assumption. Challenge only with the consequence, named, and say whether it rests on a source or on your own reasoning: "a nightly export makes Monday's report a day old, and the goal says live", never a bare "are you sure?". Challenge an answer once. If the user keeps it, it stands: add `Risk accepted: <the consequence>` to its `Decided:` entry.
- **Keep what outlives the plan**: Offer each of these once, in the next round, and save the answer with that round:
  - When an answer settles what a project term means, or goes against the Glossary, offer to define it. If the user agrees, Delegate it to [language](../../language/SKILL.md).
  - When a decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer an ADR. If the user agrees, Delegate it to [planning-record-decision](planning-record-decision.md).
- **Repeat**: While a question or a challenge is left, go back to List the open questions, with what the last answers opened.
- **Stop at "enough"**: When the user says "enough", in any words, ask no more questions. Save your recommendation for each open one as `Assumed:`, with the reason "user stopped: <why this answer>", put each challenge not yet shown in the summary, and go to Confirm the summary. "Go on until you need me" is not "enough": it still asks what only the user can answer.
- **Confirm the summary**: When no question or challenge is left and every assumption was shown, show the summary, with the parts that Definition of done names, the finish line and the whole Later list. Ask the user to confirm it, in a question of its own: an answer to the last question is not that confirmation. This approves the plan, and is the time to change a check. Then save it the same way, as a part "Summary" below the entries of the rounds, with `status: done`, and name the next step: tickets for several changes, or building for one.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- No limit on rounds or on questions. The questions end when none is left, or at "enough".
- An approach to what the goal asks for that the plan does not name is a question, and an assumption only after "enough".
- Anything more than the goal asks for is never a question: have [workspace](../../workspace/SKILL.md) add it to the Later list, with what goes wrong if it waits.
- Before you list the open questions, be able to say the plan back in three sentences.
- Each heading has its open questions or its assumptions, or says that the material answers it.
- After each round, the file holds each answer, settled or as a new open question.
- Nothing is built, and no ticket is filed, before the user confirms the summary.

## Definition of done

A plan summary the user confirmed, in the Workflow File `plan.md` with `status: done`: the goal, the scope in and out, each decision that still holds, with its reason, its rejected options and any accepted risk, the assumptions, the risks, the deferred questions, the done-when, and links to the Glossary entries and ADRs that came out of it. Stop when the user confirms it and the file holds it.
