---
name: language-simplify-prose
description: Simplifies existing text for second-language readers, with its meaning kept.
disable-model-invocation: true
argument-hint: "[text, or a file path]"
metadata:
  domain: language
  task-type: mixed
  deliverable: existing text rewritten for second-language readers, with its meaning kept
  version: 0.2.0
  status: active
---
Input: a text, or the path of a file that holds it.

1. Classify the input. If it names a concept to explain rather than a text to rewrite, name `thinking-explain-concept` and stop. If it asks for a shorter text with every fact kept, name `language-compress-prose` and stop. If it asks what a term means or for a new name, name `language-define-term` or `language-name-concept` and stop. Done when the input is an existing text to simplify.
2. List the facts of the text: every claim, number, name, condition, negation, command, path and warning, one on each line. Done when every sentence maps to at least one fact.
3. Read [the plain English rules](references/plain-english.md), and read the project's Glossary if it has one. Done when you know the rules and the terms to keep.
4. Rewrite the text by those rules. Split long sentences, put conditions first, use the active voice and common words, and turn parallel items into lists. Explain each term the reader may not know the first time it appears. The text may grow. Done when every sentence follows the rules.
5. Check every fact of the list against the result. Put back any fact that is missing, and restore any condition or negation that changed. Done when every fact is present with the same meaning.
6. Deliver. If the input was a file, rewrite that file. Otherwise reply with the simplified text. Done when the text is delivered, followed by one line that lists the terms you explained and says "facts kept: N of N".
