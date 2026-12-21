---
name: building-survey-architecture
description: Surveys a codebase for weak structure. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: ranked candidates to restructure, each with its evidence, and no code changed
  version: 0.1.0
  status: active
  requires: lucid:planning lucid:git lucid:workspace
---
Input: a codebase, or an area of it, whose structure makes changes hard.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it is a diff to review, a bug, or a restructuring that is already decided, say so and stop: the Front Door routes the request. Done when the input is code whose structure is in question.
2. Delegate to `lucid:workspace` to resume the area's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Done when you know the project's terms and the decisions that stand.
3. Choose where to look. Ask `lucid:git` two things: which files change most often, and which pairs of files in different module folders change in the same commits, with those commits. A file's module folder is the lowest folder that holds it. Count a pair from two shared commits on, and leave out commits that touch most of the code, such as a format run. Take the area the user named, with the pairs that reach into it. Otherwise take the areas where the work and the pairs are: better structure pays off there. If there is no history, say so and go on without it. Done when you have at most three areas, with the reason for each, and the list of pairs.
4. Read the code of each area, with one subagent per area if available, and note where it is hard to follow or to change:
   - One concept takes many small files to understand.
   - A module is _shallow_: its interface, which is all that a caller must know, is nearly as complex as what it hides.
   - A change in one module forces changes in others.
   - The bugs sit in how the parts are called, where no test reaches.
   - The behavior cannot be tested through a public interface.

   Then look at each pair from step 3. If neither file imports the other, it is a _hidden link_: read both, and name what they must agree on that no import shows, such as a file format, a name, an order or a copied rule. A pair is a place to look, and no proof of bad design: a module and its tests change together for a good reason.

   Done when each note has its `file:line`, and each pair has its explanation.
5. Test each suspect: imagine the module deleted. If its complexity would spread to its callers, it earns its place. If the complexity would vanish, or would come together in one better place, it is a candidate. Test a hidden link by its agreement: it is a candidate when one side can change and break the other with no error at the place of the change. Done when each suspect is a candidate or is dropped.
6. Write each candidate: the files, the friction with its evidence, what would change in plain words, what becomes easier to change and to test, the cost and the risk, and a strength: strong, worth exploring or speculative. Show the structure before and after as two small diagrams. Name a candidate that goes against an ADR only when the friction is worth reopening it, and say so. Design no interface yet. Done when each candidate has every part.
7. Rank them by what they ease against what they cost, with at most five, and recommend one to start with. If the structure is sound, say so and recommend nothing. List each hidden link with its commits, also one that is no candidate, and say why it is none. Done when the order has its reasons, and every hidden link is named.
8. Deliver the candidates, the hidden links and the recommendation in the reply, each candidate with every part from step 6, its two diagrams included, so that the user can choose without opening a file. Save the same text to the Workflow File `architecture-<area>.md` through `lucid:workspace`. Change no code. Ask which candidate the user wants to take further, and offer to have it grilled into a plan through `lucid:planning`. If the user turns one down for a reason that a later survey would need, offer to record it as an ADR the same way. Done when the reply and the file both hold every candidate with its diagrams, and the question is asked.
