---
name: planning-grill-plan
description: Grills a person until a plan is shared. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a plan summary the user confirmed
  version: 0.4.0
  status: active
  requires: lucid:language lucid:planning-record-decision lucid:workspace
---
Input: a plan, an idea or a design, as text or as a file.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it is not a plan, idea or design that the user wants drawn out by questions, rather than judged, say what it is instead and stop: the Front Door routes the request. Done when the input is a plan to grill.
2. Delegate to `lucid:workspace` to resume the plan's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then read the plan and every document, ticket or code it names. If a saved `plan.md` holds earlier rounds, its decisions stand: ask about one again only when something new speaks against it, and name what that is. Done when you can say the plan back in three sentences, and know which questions are already answered.
3. List the open questions under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer every question you can from the material, look up every fact you can find yourself, and keep only the questions that need the person. Then test each one that is left:
   - Name two plausible answers, and what each would change in the work. Keep the question if the approach, the size or the order of the work would differ. If only a detail would differ that is quick to change later, such as a name, a label or a format, write down the likeliest answer as an assumption, with its reason. Do this also when the plan itself says that the detail is missing. An approach that the plan does not name is never an assumption: it is a question, for this round or a later one.
   - Take what the plan states at its word. Whether a stated goal, deadline or scope is firm, or which year a date is in, is an assumption too, unless something in the material speaks against it. What the plan leaves out of its scope stays out: do not ask whether it may change after all.

   Note which questions depend on the answer to another. Done when each heading has its open questions or its assumptions, or says that the material answers it.
4. Ask one round: at most four questions, most important first, and fewer when fewer pass the test. Ask only questions whose answer depends on no other open question, and hold the rest for a later round. Give each question this form, with one thing asked in it:

   ```markdown
   **<the question>**
   - Recommended: <an answer that the user can accept as it stands>. <Why, in one line.>
   - Or: <another answer>. <What it would change in the work.>
   ```

   Recommend a real answer, also when you have to guess: "keep deleted files for 30 days", not "decide how long to keep them". Say what makes a guess a good one to plan with.

   In a question dialog, the two lines become the options. Show the new assumptions before the questions, one line each, and say that the user can correct any of them. If no question is left, show them and go to step 8. Done when the round is sent.
5. Read the answers. Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Then save the round to the Workflow File `plan.md` through `lucid:workspace`, before you ask the next one. Add one entry for each answer and each assumption, under its heading from step 3:

   ```markdown
   - <YYYY-MM-DD>: Decided: <the decision>. Why: <the reason>. Rejected: <each other option>, because <why it lost>.
   - <YYYY-MM-DD>: Assumed: <the assumption>. Why: <the reason>.
   - <YYYY-MM-DD>: Open: <a question that is still to ask>
   - <YYYY-MM-DD>: Deferred: <the question>, until <the date or the trigger>.
   ```

   Name every option that the user saw and did not take. Give the user's own reason. If they gave none, write "no reason given", with the one that came with the option they took. When an answer changes an earlier decision or corrects an assumption, mark the old entry as superseded, as the rules for Workflow Files say, and add the new one. Done when each answer is settled or is a new open question, and the file holds it, so that the work can stop here and nothing is asked twice.
6. Keep what outlives the plan. These documents are permanent, and `plan.md` is not:
   - When an answer settles what a project term means, or goes against the Glossary, offer to define it. If the user agrees, Delegate it to `lucid:language`.
   - When a decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer an ADR. If the user agrees, Delegate it to `lucid:planning-record-decision`.

   Offer each one once, in the next round, save the answer with that round, and then go on with the questions. Done when each such term and decision was offered.
7. Repeat steps 4 to 6 until every heading is settled or the user defers it. Done when no open question remains that the user has not deferred.
8. Show the summary and ask the user to confirm it. It holds the goal, the scope in and out, each decision that still holds, with its reason and its rejected options, the assumptions, the risks, the deferred questions, the done-when, and links to the Glossary entries and ADRs that came out of it. Then save it the same way, as a part "Summary" below the entries of the rounds, with `status: done`. Done when the user confirms it and the file holds it.
