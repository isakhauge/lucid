---
name: thinking
description: "Reasoning multitool that tests an idea, a plan or a problem by adversarial critique, pre-mortem or first-principles decomposition. Use when the user asks whether an idea is good or how a plan could go wrong, or wants a problem broken down to first principles."
---

## North star

The user gets the one reasoning result their request calls for, from the skill that owns it, complete.

## Moves

Input: a request to reason about an idea, a plan or a problem. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| an idea whose weak points and hidden assumptions need finding | [thinking-critique-idea](references/thinking-critique-idea.md) | the ranked weak points, the hidden assumptions and the strongest counter-argument |
| a plan whose likely causes of failure need finding before it starts | [thinking-premortem-plan](references/thinking-premortem-plan.md) | the ranked causes of failure, with warning signs and preventions |
| a problem that needs first principles and independent parts | [thinking-decompose-problem](references/thinking-decompose-problem.md) | the first principles, the parts with their dependencies, and the part to start with |

1. Match the request to one row. If two rows fit, also when the request names both jobs, ask which result they want, or which comes first, in the rows' words. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when one row is chosen, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1. If it fits none, do as step 1 says. If a part is missing, say which. Done when the user has the result.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. It does no reasoning itself.
- Load no skill before the user has answered which of two rows they want.

## Definition of done

The user holds the result that the row expects back, or the request is settled. Stop then.

## Boundaries

- Settling a plan, choosing between options or recording a decision is not thinking: its output is decisions someone acts on. Critiquing or pre-morteming a plan stays here.
- Drawing out what a person already knows is not thinking either.
- These fit no row: do as Match says.
