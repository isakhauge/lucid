---
type: regex
tag: Task
target: { source: file, path: plugins/lucid/skills/language-explain-concept/SKILL.md }
pattern: |-
  ^-{3}
  name: language-explain-concept
  description: Explains a concept\. Internal to lucid:language\.
  user-invocable: false
  metadata:
    task-type: judgment
    deliverable: an explanation in the order a newcomer needs it, with each term defined before use
    version: 0\.4\.2
    status: active
  -{3}
  ## North star

  A newcomer reads the explanation once, from top to bottom, and never meets a word they were not given first\.

  ## Principles

  - Order carries the explanation\. A reader who meets an unknown term stops following, however good its definition is further down\.
  - The problem comes before the solution, because a concept makes sense only once the reader sees what it is for\.
  - An example the reader can picture does more than a more exact definition, because the reader can check their understanding against it\.

  ## Moves

  Input: a concept to explain, and optionally who the reader is\. Check it first\. If it is an existing text to make easier to read, if the user wants to settle what a term means in the project, or if the user needs to know how an area of code works, say so and stop: the Front Door routes the request\.

  Find the reader first, order the terms before you write, and deliver last\.

  - \*\*Find the reader\*\*: what they already know, and why they need the concept\. If the user does not say, assume a capable reader who is new to the field, and say so in one line\. Read the project's Glossary if it has one\.
  - \*\*Order the terms\*\* the explanation needs, so that each term uses only terms before it and words the reader knows\.
  - \*\*Write\*\* the explanation\. Start with the problem that the concept solves, in one or two sentences\. Then define each term in that order, in plain words, each with one concrete example\. Then show how the parts work together, and end with one common misunderstanding and its correction\.
  - \*\*Read it as the reader\.\*\* Mark each technical word that is not defined before its first use and that the reader does not know, and define it or remove it\.
  - \*\*Deliver\*\* the explanation, and end with one line that offers more depth on any one term\.

  ## Invariants

  - The reader is stated\. An assumed reader is stated in one line\.
  - Every term is defined before its first use, in plain words, with one concrete example\.
  - The last line offers more depth on any one term\.

  ## Definition of done

  One explanation for the stated reader: the problem, the terms in order, how the parts work together, one common misunderstanding with its correction, and the line that offers more depth\. No technical word is left that the reader does not know and the text does not define\. Stop when it is delivered\.\n$
---
