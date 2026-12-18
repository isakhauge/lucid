---
name: inquiry
description: Finds answers with evidence. Use when asked how code works, why something fails, what sources say, to list concepts or question the user on a design.
argument-hint: "[what you want to find out]"
metadata:
  task-type: judgment
  deliverable: the result of the inquiry skill that fits the request
  version: 0.2.0
  status: active
  requires: lucid:inquiry-grill-plan lucid:inquiry-research-question lucid:inquiry-explore-codebase lucid:inquiry-diagnose-bug lucid:inquiry-extract-concepts lucid:inquiry-elicit-concepts
---
This Front Door routes each request to the inquiry skill that does the work, and composes its result. It does no inquiry itself.

| Situation | Delegate to | Expect back |
|---|---|---|
| a plan, idea or design that is not yet a shared understanding | `lucid:inquiry-grill-plan` | the summary the user confirmed |
| a question whose answer lies in docs, standards, papers or data | `lucid:inquiry-research-question` | the answer, with cited findings |
| code whose workings the user needs to understand | `lucid:inquiry-explore-codebase` | a map of the code, step by `file:line` step |
| something broken, and the user needs the cause | `lucid:inquiry-diagnose-bug` | the root cause with its evidence chain, and no fix |
| text, code or data whose concepts the user wants listed | `lucid:inquiry-extract-concepts` | the concepts, each with its evidence, and the open questions |
| concepts that sit in the user's own head, to draw out by asking | `lucid:inquiry-elicit-concepts` | the concept list the user confirmed |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain finds knowledge and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.
