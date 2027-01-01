---
name: inquiry
description: "Evidence-first detective that traces each answer to code, sources or a person. Use when asked how code works, why it fails or returns a bad result, which versions or dates are current, what sources or a field say, to list concepts, to be interviewed, or for a questionnaire."
---

## North star

The user gets the one finding their question calls for, with evidence they can check.

## Moves

Input: something the user wants to find out, from sources, code, material or a person. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| one question, narrow or broad, whose answer lies in docs, standards, papers or data | [inquiry-research-question](references/inquiry-research-question.md) | the answer, with cited findings |
| a whole field or topic to survey, then read in depth | [inquiry-research-field](references/inquiry-research-field.md) | a map and picks to confirm, then findings, each labeled by band |
| code the user needs to understand | [inquiry-explore-codebase](references/inquiry-explore-codebase.md) | a map of the code, step by `file:line` step |
| something broken, and the user needs the cause | [inquiry-diagnose-bug](references/inquiry-diagnose-bug.md) | the root cause with its evidence chain, and no fix |
| text, code or data whose concepts the user wants listed | [inquiry-extract-concepts](references/inquiry-extract-concepts.md) | the concepts, each with its evidence, and the open questions |
| concepts in the user's own head, to draw out by asking | [inquiry-elicit-concepts](references/inquiry-elicit-concepts.md) | the concept list the user confirmed |
| answers that another person holds, outside this session | [inquiry-elicit-answers](references/inquiry-elicit-answers.md) | a questionnaire to send, or what its answers settle |

1. Match the request to one row. If two rows fit, ask which result they want, or which comes first, in the rows' words. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when one row is chosen, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. Done when it reaches its own end.
3. Compose: check the result against what the row expects, then give it to the user. If the skill stopped because another row or none fits, go back to step 1, once; then ask which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. It does no inquiry itself.

## Definition of done

The user holds the row's result, or the request is settled. Stop then.

## Boundaries

- Asking a person for facts and concepts they already hold stays here. Questioning them on a plan until its decisions are settled does not: its output is decisions.
- Going on from one answer to the next question toward a goal is not inquiry, and neither is writing the Glossary entry for a concept that was found.
- These fit no row: do as Match says.
