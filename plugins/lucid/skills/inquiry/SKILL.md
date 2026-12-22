---
name: inquiry
description: Evidence-first detective that traces each answer to code, sources or a person. Use when asked how code works, why it fails or returns a bad result, which versions or dates are current, what sources or a field say, to list concepts, to be interviewed, or for a questionnaire.
argument-hint: "[what you want to find out]"
metadata:
  task-type: judgment
  deliverable: the result of the inquiry skill that fits the request
  version: 0.4.0
  status: active
  requires: lucid:inquiry-research-question lucid:inquiry-research-field lucid:inquiry-explore-codebase lucid:inquiry-diagnose-bug lucid:inquiry-extract-concepts lucid:inquiry-elicit-concepts lucid:inquiry-elicit-answers
---
## North star

The user gets the one finding their question calls for, from the skill that owns it, with evidence they can check.

## Moves

Input: something the user wants to find out, from sources, code, material or a person. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| one question, narrow or broad, whose answer lies in docs, standards, papers or data | `lucid:inquiry-research-question` | the answer, with cited findings |
| a whole field or topic to survey, then read in depth | `lucid:inquiry-research-field` | a map and picks to confirm, then findings, each labeled by band |
| code whose workings the user needs to understand | `lucid:inquiry-explore-codebase` | a map of the code, step by `file:line` step |
| something broken, and the user needs the cause | `lucid:inquiry-diagnose-bug` | the root cause with its evidence chain, and no fix |
| text, code or data whose concepts the user wants listed | `lucid:inquiry-extract-concepts` | the concepts, each with its evidence, and the open questions |
| concepts that sit in the user's own head, to draw out by asking | `lucid:inquiry-elicit-concepts` | the concept list the user confirmed |
| answers that another person holds, outside this session | `lucid:inquiry-elicit-answers` | a questionnaire to send, or what its answers settle |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain finds knowledge and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If that row has already stopped once, ask the user which result they want. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the inquiry skill that does the work, and composes its result. It does no inquiry itself.

## Definition of done

The user holds the result of the inquiry skill that fits the request, in the shape its row expects back, with any missing part named. Stop when the result is given or the request is declined.

## Boundaries

- Asking a person for facts and concepts they already hold stays here. Questioning them on a plan until its decisions are settled does not: its output is decisions.
- Going on from one answer to the next question, over several rounds toward a goal, is not inquiry: this Skill Domain answers the question it is given.
- Writing the Glossary entry for a concept that was found is not inquiry either.
- Decline each as in Match: this Front Door Delegates only to its own rows.
