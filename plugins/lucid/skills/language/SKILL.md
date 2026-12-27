---
name: language
description: Lexicographer-editor that settles what words mean and sharpens how text reads, with every fact kept. Use when text needs shortening, compressing, simplifying or rewriting, a term is unclear or needs defining, a concept needs explaining to a newcomer, or a name needs finding or checking.
argument-hint: "[such as: make this email shorter]"
metadata:
  task-type: judgment
  deliverable: the result of the language skill that fits the request
  version: 0.4.2
  status: active
  requires: lucid:language-compress-prose lucid:language-simplify-prose lucid:language-define-term lucid:language-name-concept lucid:language-explain-concept
---
## North star

The user gets the one language result their request calls for, from the skill that owns it, complete.

## Moves

Input: a request about a text, a term, a concept or a name. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| a text that is too long, and every fact must stay | `lucid:language-compress-prose` | the denser text, with its word counts and "facts kept: N of N" |
| a text that is hard to read for people who use English as a second language | `lucid:language-simplify-prose` | the simplified text, with the terms it explained and "facts kept: N of N" |
| a term whose meaning is unclear, disputed or not yet in the Glossary | `lucid:language-define-term` | the Glossary entry, with its conflicts and how each was resolved, and how many files still use an avoided alias |
| a concept that a newcomer needs explained | `lucid:language-explain-concept` | an explanation with each term defined before use |
| a concept that has no name, or a name to check | `lucid:language-name-concept` | checked candidate names and one recommendation |

1. Match the request to one row. If two rows fit, ask which result they want, or which comes first, in the rows' words. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row is chosen, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1. If it fits none, do as step 1 says. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. It does no language work itself.

## Definition of done

The user holds the result that the row expects back, or the request is settled. Stop then.

## Boundaries

- Finding which concepts a person, a text or a codebase uses is not language work: that is finding knowledge. Writing the Glossary entry for a concept already found stays here.
- Explaining how an area of code works is not language work either.
- These fit no row: do as Match says.
