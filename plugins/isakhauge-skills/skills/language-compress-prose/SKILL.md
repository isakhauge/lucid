---
name: language-compress-prose
description: Compresses prose to a higher density with no fact lost.
disable-model-invocation: true
argument-hint: "[text, or a file path]"
metadata:
  domain: language
  task-type: sequential
  deliverable: denser text with no fact lost
  version: 0.1.0
  status: active
---
Input: a text, or the path of a file that holds it. An optional target density, such as "half the length" or "terse fragments".

1. Classify the input. If it asks for text that second-language readers can follow, name `language-simplify-prose` and stop. If it asks what a term means or for a new name, name `language-define-term` or `language-name-concept` and stop. Done when the input is a text to compress.
2. Read [the compression procedure](references/compression.md) and follow its three passes. Done when the fact list exists.
3. Compress the text to the target density. With no target, compress as far as the reader can still read: terse fragments for steps followed in order, full sentences for reasoning. Done when pass 2 of the procedure is applied.
4. Check every fact of the list against the result, and put back any fact that is missing or changed. Done when every fact is present with its conditions and negations.
5. Deliver. If the input was a file, rewrite that file. Otherwise reply with the compressed text. Done when the text is delivered, followed by one line with the word counts, the ratio and "facts kept: N of N".
