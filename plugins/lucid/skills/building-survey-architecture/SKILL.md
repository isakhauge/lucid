---
name: building-survey-architecture
description: Surveys a codebase for weak structure. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: ranked candidates to restructure, each with its evidence, and no code changed
  version: 0.1.0
  status: active
  requires: lucid:planning
---
Input: a codebase, or an area of it, whose structure makes changes hard.

1. Check the input. If it is a diff to review, a bug, or a restructuring that is already decided, say so and stop: the Front Door routes the request. Done when the input is code whose structure is in question.
2. Read [the workflow file reference](references/workflow-files.md), and resume the area's workflow if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Done when you know the project's terms and the decisions that stand.
3. Choose where to look. Take the area the user named. Otherwise count which files change most often, and which change together, with `git log --name-only`: better structure pays off where the work happens. Done when you have at most three areas, with the reason for each.
4. Read the code of each area, with one subagent per area if available, and note where it is hard to follow or to change:
   - One concept takes many small files to understand.
   - A module is _shallow_: its interface, which is all that a caller must know, is nearly as complex as what it hides.
   - A change in one module forces changes in others.
   - The bugs sit in how the parts are called, where no test reaches.
   - The behavior cannot be tested through a public interface.

   Done when each note has its `file:line`.
5. Test each suspect: imagine the module deleted. If its complexity would spread to its callers, it earns its place. If the complexity would vanish, or would come together in one better place, it is a candidate. Done when each suspect is a candidate or is dropped.
6. Write each candidate: the files, the friction with its evidence, what would change in plain words, what becomes easier to change and to test, the cost and the risk, and a strength: strong, worth exploring or speculative. Show the structure before and after as two small diagrams. Name a candidate that goes against an ADR only when the friction is worth reopening it, and say so. Design no interface yet. Done when each candidate has every part.
7. Rank them by what they ease against what they cost, with at most five, and recommend one to start with. If the structure is sound, say so and recommend nothing. Done when the order has its reasons.
8. Deliver the candidates and the recommendation in the reply, each candidate with every part from step 6, its two diagrams included, so that the user can choose without opening a file. Save the same text to the Workflow File `architecture-<area>.md`. Change no code. Ask which candidate the user wants to take further, and offer to have it grilled into a plan through `lucid:planning`. If the user turns one down for a reason that a later survey would need, offer to record it as an ADR the same way. Done when the reply and the file both hold every candidate with its diagrams, and the question is asked.
