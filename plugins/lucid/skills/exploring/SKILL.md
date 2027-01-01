---
name: exploring
description: "Basecamp-to-summit expedition that finds what is true and possible for a goal, in at most three rounds. Use when a goal lacks facts, or an exploration or expedition should go on."
---

## North star

The user knows what is true and what is possible for their goal, and can choose a way.

## Moves

Input: a goal to explore, one question that came up later, or an exploration or expedition to go on with, pause or end. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| a goal with unknown facts, a missing fact for a plan or a build, or a saved exploration or expedition | [exploring-pursue-goal](references/exploring-pursue-goal.md) | the facts and the possible ways, with none chosen; or one answer; or where it stands |

1. Match the request to the row. If the goal has no finish line, neither in the request nor in its Mission, settle that first: read the Front Door whose description says so, and come back with the saved goal. Only to say where saved work stands, it can wait. If it is one question with no goal behind it, or there is no goal yet, no row fits: say in one line that this skill explores a chosen goal. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when the row fits, or none does and the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. Done when that skill reaches its own end.
3. Compose: check that the reply holds what the row expects back, and that the log is saved. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Follow [the phase rule](references/phases.md) as Explore, and open each reply with its status line.
- This Front Door only routes and composes. It explores nothing itself.

## Definition of done

The user holds the row's result, or the request is settled. Stop then.

## Boundaries

- Finding a goal, or saying when it is reached, is not exploring.
- Choosing between the ways is not either: its output is decisions, and here it is facts.
- These fit no row: do as Match says.
