---
name: language
description: Lexicographer-editor that settles what words mean and sharpens how text reads, with every fact kept. Use when text needs shortening, compressing, simplifying or rewriting, a term is unclear or needs defining, a concept needs explaining to a newcomer, or a name needs finding or checking.
argument-hint: "[what you want to do with words]"
metadata:
  task-type: judgment
  deliverable: the result of the language skill that fits the request
  version: 0.4.1
  status: active
  requires: lucid:language-compress-prose lucid:language-simplify-prose lucid:language-define-term lucid:language-name-concept lucid:language-explain-concept
---
## North star

The user gets the one language result their request calls for, from the skill that owns it, complete.

## Moves

Input: a request about a text, a term, a concept or a name. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| a text that is too long, and every fact must stay | `lucid:language-compress-prose` | the denser text, with its word counts and "facts kept: N of N" |
| a text that is hard to read for people who use English as a second language | `lucid:language-simplify-prose` | the simplified text, with the terms it explained and "facts kept: N of N" |
| a term whose meaning is unclear, disputed or not yet in the Glossary | `lucid:language-define-term` | the Glossary entry, with its conflicts and how each was resolved, and how many files still use an avoided alias |
| a concept that a newcomer needs explained | `lucid:language-explain-concept` | an explanation with each term defined before use |
| a concept that has no name, or a name to check | `lucid:language-name-concept` | checked candidate names and one recommendation |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If no row fits, say that this Skill Domain works on words and their meaning and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the language skill that does the work, and composes its result. It does no language work itself.

## Definition of done

The user holds the result of the language skill that fits the request, in the shape its row expects back, with any missing part named. Stop when the result is given or the request is declined.

## Boundaries

- Finding which concepts a person, a text or a codebase uses is not language work: that is finding knowledge. Writing the Glossary entry for a concept already found stays here.
- Explaining how an area of code works is not language work either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
