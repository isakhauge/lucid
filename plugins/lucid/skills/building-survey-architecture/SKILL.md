---
name: building-survey-architecture
description: Surveys code structure. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: ranked candidates to restructure, each with its evidence, and no code changed
  version: 0.2.1
  status: active
  requires: lucid:planning lucid:git lucid:workspace
---
## North star

The user knows which one restructuring would ease their work most, and sees the evidence without opening a file.

## Terms

- _Shallow_ module: one whose interface, which is all that a caller must know, is nearly as complex as what it hides.
- _Hidden link_: two files that change together while neither imports the other.

## Moves

Input: a codebase, or an area of it, whose structure makes changes hard. Check it first. If it is a diff to review, a bug, or a restructuring that is already decided, say so and stop: the Front Door routes the request.

Take the moves in this order, because a candidate without a tested suspect behind it is only taste.

- **Learn the terms**: Delegate to `lucid:workspace` to resume the area's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says, to learn the project's terms and the decisions that stand.
- **Choose where to look**: Ask `lucid:git` two things: which files change most often, and which pairs of files in different module folders change in the same commits, with those commits. A file's module folder is the lowest folder that holds it. Count a pair from two shared commits on, and leave out commits that touch most of the code, such as a format run. Take the area the user named, with the pairs that reach into it. Otherwise take the areas where the work and the pairs are: better structure pays off there. If there is no history, say so and go on without it.
- **Read**: Read the code of each area, with one subagent per area if available, and note where it is hard to follow or to change:
  - One concept takes many small files to understand.
  - A module is _shallow_.
  - A change in one module forces changes in others.
  - The bugs sit in how the parts are called, where no test reaches.
  - The behavior cannot be tested through a public interface.

  Then look at each pair. If neither file imports the other, it is a _hidden link_: read both, and name what they must agree on that no import shows, such as a file format, a name, an order or a copied rule. A pair is a place to look, and no proof of bad design: a module and its tests change together for a good reason.
- **Test each suspect**: Imagine the module deleted. If its complexity would spread to its callers, it earns its place. If the complexity would vanish, or would come together in one better place, it is a candidate. Test a hidden link by its agreement: it is a candidate when one side can change and break the other with no error at the place of the change.
- **Write each candidate**: The files, the friction with its evidence, what would change in plain words, what becomes easier to change and to test, the cost and the risk, and a strength: strong, worth exploring or speculative. Show the structure before and after as two small diagrams.
- **Rank**: Rank them by what they ease against what they cost, with at most five, and recommend one to start with. Give the reasons for the order. If the structure is sound, say so and recommend nothing. List each hidden link with its commits, also one that is no candidate, and say why it is none.
- **Deliver**: Deliver the candidates, the hidden links and the recommendation in the reply, each candidate with every part, its two diagrams included, so that the user can choose without opening a file. Save the same text to the Workflow File `architecture-<area>.md` through `lucid:workspace`. Ask which candidate the user wants to take further, and offer to have it grilled into a plan through `lucid:planning`. If the user turns one down for a reason that a later survey would need, offer to record it as an ADR the same way.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Change no code, and design no interface yet.
- Survey at most three areas, and name at most five candidates.
- Each note has its `file:line`, and each pair has its explanation.
- Name every hidden link with its commits, also one that is no candidate.
- Name a candidate that goes against an ADR only when the friction is worth reopening it, and say so.

## Definition of done

Ranked candidates to restructure, each with its evidence and its two diagrams, the hidden links and one recommendation, or the finding that the structure is sound, and no code changed. Stop when the reply and the Workflow File both hold them, and the user was asked which candidate to take further.
