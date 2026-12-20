---
name: planning-chart-map
description: Charts the decisions toward a goal. Internal to lucid:planning.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a map of decision tickets toward a destination, with fog
  version: 0.3.0
  status: active
  requires: lucid:workspace lucid:tracking
---
Input: a destination: a goal that needs several decisions before anyone can build it.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If the decisions are made, if there is only one decision between known options, if a decision is made and needs a record, or if a saved map needs its next ticket settled, say so and stop: the Front Door routes the request. Done when the input is a destination that needs several decisions.
2. Delegate to `lucid:workspace` to resume the destination's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then write the destination in one paragraph: what exists when the map ends, in the terms of the project's Glossary. Ask the user to confirm it, and list what is out of scope. Done when the user confirms the destination.
3. Collect the notes: the constraints, conventions and sources that every ticket must respect. Done when each note is one line.
4. List the decisions that stand between here and the destination. Write each one as a ticket with one question and the parts its answer must settle. Give each ticket its type from [the map form](references/map-form.md): `grilling`, `weighing`, `research`, `prototype` or `task`. Where a decision needs knowledge that nobody has, add a research ticket before it. Done when each ticket has one question and one type.
5. Order the tickets. Mark each ticket that waits for another as blocked by it, and put the ones that can start now first. Done when the order has no cycle.
6. Leave the fog open. Put each area whose question cannot be asked until earlier tickets close under "Not yet specified", and write no ticket for it. Done when every area is a ticket, fog, or out of scope.
7. Write the map in the map form, and save it to the Workflow File `map.md` through `lucid:workspace`. Delegate to `lucid:tracking` to file each ticket in the Mission's `decisions/`. Offer to move the map to a lasting place, such as an issue tracker, and have `lucid:tracking` create the tickets there only when the user agrees. Done when the files hold the map and its tickets, and they exist in any other place the user chose.
8. Report the destination, the tickets in order with what blocks each one, and the fog. Done when the report is given.
