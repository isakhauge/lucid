---
name: language
description: Routes work on words and their meaning to the language skill that does it. Use when text needs to be shorter or easier to read, when a term needs a settled meaning, or when a concept needs a name.
disable-model-invocation: true
argument-hint: "[what you want to do with words]"
metadata:
  domain: language
  task-type: judgment
  deliverable: routing only
  version: 0.1.0
  status: active
  requires: lucid:language-compress-prose lucid:language-simplify-prose lucid:language-define-term lucid:language-name-concept
---
This Front Door routes only. Match the user's situation to one row, name that skill with its slash command and the input it needs, and stop. The named skill does the work.

| Situation | Skill |
|---|---|
| a text that is too long, and every fact must stay | `/lucid:language-compress-prose` |
| a text that is hard to read for people who use English as a second language | `/lucid:language-simplify-prose` |
| a term whose meaning is unclear, disputed or not yet in the Glossary | `/lucid:language-define-term` |
| a concept that has no name, or a name to check | `/lucid:language-name-concept` |

If two rows fit, name both and ask which one the user means. If no row fits, say that the language Domain does not cover the request.
