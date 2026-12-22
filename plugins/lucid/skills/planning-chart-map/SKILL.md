---
name: planning-chart-map
description: Charts the decisions toward a goal. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a map of decision tickets toward a destination, with fog
  version: 0.4.1
  status: active
  requires: lucid:workspace lucid:tracking
---
## North star

Everyone can see which decisions stand between here and the destination, which one to take next, and what cannot be asked yet.

## Principles

- Fog is information. An area that is honestly marked unknown is safer than a ticket with a guessed question.
- One ticket, one question, because a ticket that asks two things closes only half.

## Moves

Input: a destination: a goal that needs several decisions before anyone can build it. Check it first. If the decisions are made, if there is only one decision between known options, if a decision is made and needs a record, or if a saved map needs its next ticket settled, say so and stop: the Front Door routes the request.

Fix the destination first, and save and report last. The moves between them feed each other: a new ticket can clear fog or change the order.

- **Fix the destination**: Delegate to `lucid:workspace` to resume the destination's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then write the destination in one paragraph: what exists when the map ends, in the terms of the project's Glossary. Ask the user to confirm it, and list what is out of scope.
- **Collect the notes**: Collect the constraints, conventions and sources that every ticket must respect, one line for each.
- **List the decisions**: List the decisions that stand between here and the destination. Write each one as a ticket with one question and the parts its answer must settle. Give each ticket its type from [the map form](references/map-form.md): `grilling`, `weighing`, `research`, `prototype` or `task`. Where a decision needs knowledge that nobody has, add a research ticket before it.
- **Order the tickets**: Mark each ticket that waits for another as blocked by it, and put the ones that can start now first.
- **Leave the fog open**: Put each area whose question cannot be asked until earlier tickets close under "Not yet specified".
- **Save the map**: Write the map in the map form, and save it to the Workflow File `map.md` through `lucid:workspace`. Delegate to `lucid:tracking` to file each ticket in the Mission's `decisions/`. Offer to move the map to a lasting place, such as an issue tracker, and have `lucid:tracking` create the tickets there only when the user agrees.
- **Report**: Report the destination, the tickets in order with what blocks each one, and the fog.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Ask the user to confirm the destination before you list decisions.
- Each ticket has one question and one type: `grilling`, `weighing`, `research`, `prototype` or `task`.
- The order has no cycle.
- Every area is a ticket, fog, or out of scope. Write no ticket for fog.
- Create tickets in a lasting place, such as an issue tracker, only when the user agrees.

## Definition of done

A map of decision tickets toward a destination the user confirmed, with fog, in the Workflow File `map.md`, and its tickets in the Mission's `decisions/` and in any other place the user chose. Stop when the report gives the destination, the tickets in order with what blocks each one, and the fog.
