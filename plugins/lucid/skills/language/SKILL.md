---
name: language
description: Improves words and wording. Use when the user asks to shorten, compress, simplify or rewrite text, when a term is unclear or needs defining, a concept needs explaining to a newcomer, or a name needs finding or checking.
argument-hint: "[what you want to do with words]"
metadata:
  task-type: judgment
  deliverable: the result of the language skill that fits the request
  version: 0.3.0
  status: active
  requires: lucid:language-compress-prose lucid:language-simplify-prose lucid:language-define-term lucid:language-name-concept lucid:language-explain-concept
---
This Front Door routes each request to the language skill that does the work, and composes its result. It does no language work itself.

| Situation | Delegate to | Expect back |
|---|---|---|
| a text that is too long, and every fact must stay | `lucid:language-compress-prose` | the denser text, with its word counts and "facts kept: N of N" |
| a text that is hard to read for people who use English as a second language | `lucid:language-simplify-prose` | the simplified text, with the terms it explained and "facts kept: N of N" |
| a term whose meaning is unclear, disputed or not yet in the Glossary | `lucid:language-define-term` | the Glossary entry, with its conflicts and how each was resolved, and how many files still use an avoided alias |
| a concept that a newcomer needs explained | `lucid:language-explain-concept` | an explanation with each term defined before use |
| a concept that has no name, or a name to check | `lucid:language-name-concept` | checked candidate names and one recommendation |

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain works on words and their meaning and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.
