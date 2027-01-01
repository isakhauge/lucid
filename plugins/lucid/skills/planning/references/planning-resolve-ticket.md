# planning-resolve-ticket

Resolves a decision ticket.

## North star

Up to four questions on the map have an answer that the right person gave, and the rest of the map is true again.

## Principles

- An answer changes more than its own ticket. The map is right only once the fog and the other tickets were read against it.

## Moves

Input: a saved decision map, and optionally the tickets to settle. Check it first. If there is no map yet, or the ticket is a build ticket, or the decision belongs to no map, say so and stop: the Front Door routes the request.

Take the moves in this order. Claim before any work, because another session may hold the ticket.

- **Find the map**: Delegate to [workspace](../../workspace/SKILL.md) to find the map's Mission. Find the map, as a Workflow File or in the issue tracker the user named, and read it, but not every ticket. Ask [tracking](../../tracking/SKILL.md) for its tickets and which ones are ready. Read the project's domain documents as [the domain document reference](domain-docs.md) says.
- **Claim the tickets**: Take the ones the user named, otherwise the ready ones in order, up to four that do not depend on each other. Have [tracking](../../tracking/SKILL.md) claim each before any work, and leave out one that another session has. Then read them, and the closed tickets they build on. If no ticket is open and "Not yet specified" still holds an item, the map is not finished. Take the first item that the closed tickets now make clear enough to ask as one question. If there is none, ask the user what is still unclear about the first item: the answer gives the question, or a fact to research first. Have [tracking](../../tracking/SKILL.md) file that question as a ticket, remove from the item what the ticket covers, and go on with the ticket. If the user says that the item no longer matters, move it to "Out of scope" with the reason, and look at the next one. If no ticket is ready for any other reason, say what each open one waits for, and stop.
- **Settle them**: First have [inquiry](../../inquiry/SKILL.md) look up each fact that an answer depends on and the tickets lack. Then settle each by its type. Before you ask about the ones that the user decides, have [tracking](../../tracking/SKILL.md) give each of those tickets back, with its question as its `next` and `waits-for: you`, because a question can end the turn. Put them in one dialog: one question for each ticket, on one subject, with your recommendation.
  - `weighing`: Delegate to [planning-weigh-options](planning-weigh-options.md), and take its recommendation into the question.
  - `grilling`: Delegate to [planning-grill-plan](planning-grill-plan.md), with the questions of these tickets and of the weighed ones as the plan. It asks each of them, and turns none into an assumption, except when the user says "enough". Then it saves your recommendation in `plan.md` as `Assumed:`, with "user stopped: <why this answer>", and the ticket stays open until the user confirms the summary.
  - `research`: Delegate to [inquiry](../../inquiry/SKILL.md).
  - `prototype`: this Skill Domain writes no code. Say what the prototype must show, and have [tracking](../../tracking/SKILL.md) give the ticket back, with a `next` that says it waits for the verdict of the user. The ticket stays open until the user comes back with the verdict.
  - `task`: do the part you can do, with the user's agreement for anything outside the project. Give the user exact steps for the rest.

 
- **Close them**: Have [tracking](../../tracking/SKILL.md) close each ticket that has its answer, with the answer as its result, and with "user stopped: <why this answer>" as its reason if the user confirmed it after "enough", and give back any other that is still claimed. Add one line for each to the map, with a link to the ticket: under "Findings so far" for a `research` ticket, and under "Decisions so far" for any other. If the map has no "Findings so far", add that part after "Decisions so far" when you need it, and leave the lines that are already on the map where they are.
- **Update the map**: Update the rest of the map from the answers, once:
  - Turn each item under "Not yet specified" whose question is clear now into a ticket, and remove it there.
  - Change or give up the tickets that are wrong now.
  - Give up a ticket that now lies beyond the destination, with one line under "Out of scope".

  Have [tracking](../../tracking/SKILL.md) do this with the tickets.
- **Offer a record**: If a decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer to record it, and Delegate to [planning-record-decision](planning-record-decision.md) if the user agrees.
- **Report**: Report each decision, or the findings as findings, what changed on the map, and the tickets that are ready now. If no ticket and no "Not yet specified" item is left, set the map to `status: done`, say that every decision on the map is made, and have [workspace](../../workspace/SKILL.md) save what the goal still lacks as the `next` of the Mission, such as tickets to build.

## Invariants

- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Where the type needs the user, the answer comes from the user: never answer in their place, unless they said to go on until you need them, or said "enough" and then confirmed your recommendation.
- Settle at most four tickets in one go, and none whose answer could change the question or the options of another.
- Write no code: this Skill Domain writes none.
- In a `task` ticket, do nothing outside the project without the user's agreement.
- The map and the closed tickets agree.
- A finding is a fact and not a choice: what to do about it is a question for the user, in a ticket of its own.
- Every part that the ticket says to decide has an answer before it closes.

## Definition of done

Up to four decision tickets closed with their answers, and the map updated, so that every open ticket still asks a question that stands between here and the destination; or a ticket left waiting, with its next step written. Stop when the report gives the decisions or the findings, what changed on the map and the tickets that are ready now.
