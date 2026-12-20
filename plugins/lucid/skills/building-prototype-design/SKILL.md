---
name: building-prototype-design
description: Prototypes a design to answer one question. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a throwaway prototype that answers one design question, with the verdict
  version: 0.1.0
  status: active
  requires: lucid:git lucid:workspace lucid:tracking
---
Input: a design question that needs something to try or to look at.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If reading, a comparison or a conversation can answer it, or if the user wants the real feature, say so and stop: the Front Door routes the request. Done when the input is a question that a prototype can answer.
2. Delegate to `lucid:workspace` to resume the question's Mission if one is saved, and read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Write the question in one sentence, with what the user will be able to decide after trying the prototype. Done when the question is written.
3. Choose the form by the question:
   - "Does this logic hold up?", about states, rules or data: one HTML file that opens with a double click, with no server and no install. It shows the whole state in the project's words, has one button for each action, and has a few guided cases: the normal one, an awkward one, and one that should be refused. Keep the logic in pure functions apart from the page, so that it can move to the real code.
   - "What should it look like?": three versions that differ in structure, not only in color, in the project's own components and styles. Put them in the page where the result would live, with a switch between them that shows only outside production.

   If both fit, take the one that the code around it suggests, and say so. Done when the form is chosen.
4. Build it. Mark it as a prototype in its name and at the top. Keep state in memory, use no real data store, and write no tests and no error handling beyond what it needs to run. Add no dependency. Done when it starts with one command or a double click, and you ran it or opened it once.
5. Give it to the user: how to start it, the question, and what to try first. Change it as they ask, within the same question. Done when the user gives a verdict, or says they will come back with one.
6. Keep the answer, not the prototype. Save the question, the verdict and the reason to the Workflow File `prototype-<question>.md` through `lucid:workspace`. If a decision ticket asked the question, have `lucid:tracking` write the verdict under its "Result". Done when the answer is saved.
7. Ask whether to delete the prototype, or to keep it on a branch of its own outside the main line, which you Delegate to `lucid:git`. Do what the user says, and touch only files that you made. Done when the main line holds no prototype code, or the user chose to leave it there.
8. Report the verdict, where the prototype is, and which part of it, such as the pure functions, is worth moving to the real code. Done when the report is given.
