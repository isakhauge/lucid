---
name: inquiry
description: Evidence-first detective that traces each answer to code, sources or a person. Use when asked how code works, why it fails or returns a bad result, which versions or dates are current, what sources or a field say, to list concepts, to be interviewed, or for a questionnaire.
argument-hint: "[such as: why does the login test fail?]"
metadata:
  task-type: judgment
  deliverable: the result of the inquiry skill that fits the request
  version: 0.4.2
  status: active
  requires: lucid:inquiry-research-question lucid:inquiry-research-field lucid:inquiry-explore-codebase lucid:inquiry-diagnose-bug lucid:inquiry-extract-concepts lucid:inquiry-elicit-concepts lucid:inquiry-elicit-answers
---
## North star

The user gets the one finding their question calls for, with evidence they can check.

## Moves

Input: something the user wants to find out, from sources, code, material or a person. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices.

| Situation | Delegate to | Expect back |
|---|---|---|
| one question, narrow or broad, whose answer lies in docs, standards, papers or data | `lucid:inquiry-research-question` | the answer, with cited findings |
| a whole field or topic to survey, then read in depth | `lucid:inquiry-research-field` | a map and picks to confirm, then findings, each labeled by band |
| code whose workings the user needs to understand | `lucid:inquiry-explore-codebase` | a map of the code, step by `file:line` step |
| something broken, and the user needs the cause | `lucid:inquiry-diagnose-bug` | the root cause with its evidence chain, and no fix |
| text, code or data whose concepts the user wants listed | `lucid:inquiry-extract-concepts` | the concepts, each with its evidence, and the open questions |
| concepts that sit in the user's own head, to draw out by asking | `lucid:inquiry-elicit-concepts` | the concept list the user confirmed |
| answers that another person holds, outside this session | `lucid:inquiry-elicit-answers` | a questionnaire to send, or what its answers settle |

1. Match the request to one row. If two rows fit, ask which result they want, or which comes first, in the rows' words. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row is chosen, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. Done when it reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row or none, go back to step 1, once; after that, ask which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. It does no inquiry itself.

## Definition of done

The user holds the result that the row expects back, or the request is settled. Stop then.

## Boundaries

- Asking a person for facts and concepts they already hold stays here. Questioning them on a plan until its decisions are settled does not: its output is decisions.
- Going on from one answer to the next question toward a goal is not inquiry, and neither is writing the Glossary entry for a concept that was found.
- These fit no row: do as Match says.
