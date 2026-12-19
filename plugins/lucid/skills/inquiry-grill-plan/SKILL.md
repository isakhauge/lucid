---
name: inquiry-grill-plan
description: Grills a person until a plan is shared. Only loaded when Delegated by lucid:inquiry; not for direct use.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a plan summary the user confirmed
  version: 0.3.0
  status: active
---
Input: a plan, an idea or a design, as text or as a file.

1. Check the input. If the user wants the idea judged rather than drawn out, needs facts from outside sources, needs to know how code works, or needs the cause of a bug, say so and stop: the Front Door routes the request. Done when the input is a plan to grill.
2. Read [the workflow file reference](references/workflow-files.md), and resume the plan's workflow if one is saved. Then read the plan and every document, ticket or code it names. Done when you can say the plan back in three sentences.
3. List the open questions under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer every question you can from the material, and keep only the questions that need the person. Done when each heading has its open questions, or says that the material answers it.
4. Ask one round: at most four questions, most important first. Put your recommended answer first in each question, and say why in one line. If the platform has a question dialog, use it. Done when the round is sent.
5. Read the answers. Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Save a running summary of what is settled and what is open to the Workflow File `plan.md`. Done when each answer is settled or is a new open question, and the file holds it.
6. Repeat steps 4 and 5 until every heading is settled or the user defers it. Done when no open question remains that the user has not deferred.
7. Show the summary and ask the user to confirm it. It holds the goal, the scope in and out, each decision with its reason, the risks, the deferred questions, and the done-when. Then save it with `status: done`. Done when the user confirms it and the file holds it.
