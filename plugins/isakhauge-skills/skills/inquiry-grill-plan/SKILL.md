---
name: inquiry-grill-plan
description: Grills a person about their plan, one question round at a time, until the plan is a shared understanding.
disable-model-invocation: true
argument-hint: "[the plan, or a file that holds it]"
metadata:
  domain: inquiry
  task-type: judgment
  deliverable: an interview of a person, one question round at a time, until the plan is a shared understanding
  version: 0.1.0
  status: active
---
Input: a plan, an idea or a design, as text or as a file.

1. Classify the input. If the user wants the idea judged rather than drawn out, name `thinking-critique-idea` and stop. If the user needs facts from outside sources, name `inquiry-research-question` and stop. If the user needs to know how code works, name `inquiry-explore-codebase` and stop. If something is broken and the user needs the cause, name `inquiry-diagnose-bug` and stop. Done when the input is a plan to grill.
2. Read the plan and every document, ticket or code it names. Done when you can say the plan back in three sentences.
3. List the open questions under six headings: goal, scope (in and out), constraints, decisions, risks, and how the user will know it is done. Answer every question you can from the material, and keep only the questions that need the person. Done when each heading has its open questions, or says that the material answers it.
4. Ask one round: at most four questions, most important first. Put your recommended answer first in each question, and say why in one line. If the platform has a question dialog, use it. Done when the round is sent.
5. Read the answers. Turn a vague answer into a concrete one with a follow-up: "fast" becomes a number with a unit, "later" becomes a date or a trigger. Update a running summary of what is settled. Done when each answer is settled, or is a new open question.
6. Repeat steps 4 and 5 until every heading is settled or the user defers it. Done when no open question remains that the user has not deferred.
7. Show the summary and ask the user to confirm it. It holds the goal, the scope in and out, each decision with its reason, the risks, the deferred questions, and the done-when. Done when the user confirms it. Write it to a file only if the user asks.
