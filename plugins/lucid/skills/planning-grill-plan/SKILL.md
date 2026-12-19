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

1. Check the input. If it is not a plan, idea or design that the user wants drawn out by questions, rather than judged, say what it is instead and stop: the Front Door routes the request. Done when the input is a plan to grill.
2. Delegate to `lucid:workspace` to resume the plan's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then read the plan and every document, ticket or code it names. If a saved `plan.md` holds earlier rounds, its decisions stand: ask about one again only when something new speaks against it, and name what that is. Done when you can say the plan back in three sentences, and know which questions are already answered.
3. List the open questions under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer every question you can from the material, look up every fact you can find yourself, and keep only the questions that need the person. Note which questions depend on the answer to another. Done when each heading has its open questions, or says that the material answers it.
4. Ask one round: at most four questions, most important first. Ask only questions whose answer depends on no other open question, and hold the rest for a later round. Put your recommended answer first in each question, and say why in one line. If the platform has a question dialog, use it. Done when the round is sent.
5. Read the answers. Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Then save the round to the Workflow File `plan.md` through `lucid:workspace`, before you ask the next one. Add one entry for each answer, under its heading from step 3:

   ```markdown
   - <YYYY-MM-DD>: Decided: <the decision>. Why: <the reason>. Rejected: <each other option>, because <why it lost>.
   - <YYYY-MM-DD>: Open: <a question that is still to ask>
   - <YYYY-MM-DD>: Deferred: <the question>, until <the date or the trigger>.
   ```

   Name every option that the user saw and did not take. Give the user's own reason. If they gave none, write "no reason given", with the one that came with the option they took. When an answer changes an earlier decision, mark the old entry as superseded, as the rules for Workflow Files say, and add the new one. Done when each answer is settled or is a new open question, and the file holds it, so that the work can stop here and nothing is asked twice.
6. Keep what outlives the plan. These documents are permanent, and `plan.md` is not:
   - When an answer settles what a project term means, or goes against the Glossary, offer to define it. If the user agrees, Delegate it to `lucid:language`.
   - When a decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer an ADR. If the user agrees, Delegate it to `lucid:planning-record-decision`.

   Offer each one once, in the next round, save the answer with that round, and then go on with the questions. Done when each such term and decision was offered.
7. Repeat steps 4 to 6 until every heading is settled or the user defers it. Done when no open question remains that the user has not deferred.
8. Show the summary and ask the user to confirm it. It holds the goal, the scope in and out, each decision that still holds, with its reason and its rejected options, the risks, the deferred questions, the done-when, and links to the Glossary entries and ADRs that came out of it. Then save it the same way, as a part "Summary" below the entries of the rounds, with `status: done`. Done when the user confirms it and the file holds it.
