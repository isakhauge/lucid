---
name: planning-resolve-ticket
description: Resolves a decision ticket. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: one decision ticket closed with its answer, and the map updated
  version: 0.3.0
  status: active
  requires: lucid:planning-grill-plan lucid:planning-weigh-options lucid:planning-record-decision lucid:inquiry lucid:workspace lucid:tracking
---
## North star

One question on the map has an answer that the right person gave, and the rest of the map is true again.

## Principles

- An answer changes more than its own ticket. The map is right only once the fog and the other tickets were read against it.

## Moves

Input: a saved decision map, and optionally the ticket to settle. Check it first. If there is no map yet, or the ticket is a build ticket, or the decision belongs to no map, say so and stop: the Front Door routes the request.

Take the moves in this order. Claim before any work, because another session may hold the ticket.

- **Find the map**: Delegate to `lucid:workspace` to find the map's Mission. Find the map, as a Workflow File or in the issue tracker the user named, and read it, but not every ticket. Ask `lucid:tracking` for its tickets and which ones are ready. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says.
- **Claim a ticket**: Choose the ticket: the one the user named, otherwise the first that is ready. Have `lucid:tracking` claim it before any work, and take the next one if another session has it. Then read it, and the closed tickets it builds on. If no ticket is open and "Not yet specified" still holds an item, the map is not finished. Take the first item that the closed tickets now make clear enough to ask as one question. If there is none, ask the user what is still unclear about the first item: the answer gives the question, or a fact to research first. Have `lucid:tracking` file that question as a ticket, remove from the item what the ticket covers, and go on with the ticket. If the user says that the item no longer matters, move it to "Out of scope" with the reason, and look at the next one. If no ticket is ready for any other reason, say what each open one waits for, and stop.
- **Settle it**: Settle it by its type:
  - `grilling`: Delegate to `lucid:planning-grill-plan`, with the ticket's question as the plan.
  - `weighing`: Delegate to `lucid:planning-weigh-options`.
  - `research`: Delegate to `lucid:inquiry`.
  - `prototype`: this Skill Domain writes no code. Say what the prototype must show, and have `lucid:tracking` give the ticket back, with a `next` that says it waits for the verdict of the user. The ticket stays open until the user comes back with the verdict.
  - `task`: do the part you can do, with the user's agreement for anything outside the project. Give the user exact steps for the rest.

 
- **Close it**: Have `lucid:tracking` close the ticket, with the answer as its result. Add one line to the map, with a link to the ticket: under "Findings so far" for a `research` ticket, and under "Decisions so far" for any other. If the map has no "Findings so far", add that part after "Decisions so far" when you need it, and leave the lines that are already on the map where they are.
- **Update the map**: Update the rest of the map from the answer:
  - Turn each item under "Not yet specified" whose question the answer made clear into a ticket, and remove it there.
  - Change or give up the tickets that the answer made wrong.
  - Give up a ticket that now lies beyond the destination, with one line under "Out of scope".

  Have `lucid:tracking` do this with the tickets.
- **Offer a record**: If the decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer to record it, and Delegate to `lucid:planning-record-decision` if the user agrees.
- **Report**: Report the decision, or the findings as findings, what changed on the map, and the tickets that are ready now. If no ticket and no "Not yet specified" item is left, set the map to `status: done`, say that every decision on the map is made, and have `lucid:workspace` save what the goal still lacks as the `next` of the Mission, such as tickets to build.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Where the type needs the user, the answer comes from the user: never answer in their place, unless they said to go on until you need them.
- Settle one ticket per request, except research tickets, which may go together.
- Write no code: this Skill Domain writes none.
- In a `task` ticket, do nothing outside the project without the user's agreement.
- The map and the closed ticket agree.
- A finding is a fact and not a choice: what to do about it is a question for the user, in a ticket of its own.
- Every part that the ticket says to decide has an answer before it closes.

## Definition of done

One decision ticket closed with its answer, and the map updated, so that every open ticket still asks a question that stands between here and the destination; or the ticket left waiting, with its next step written. Stop when the report gives the decision or the findings, what changed on the map and the tickets that are ready now.
