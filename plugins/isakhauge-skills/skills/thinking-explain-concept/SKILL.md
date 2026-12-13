---
name: thinking-explain-concept
description: Explains a concept to a newcomer, in the order the newcomer needs it, with each technical word defined before use.
disable-model-invocation: true
argument-hint: "[the concept, and who it is for]"
metadata:
  domain: thinking
  task-type: judgment
  deliverable: an explanation in the order a newcomer needs it, with each term defined before use
  version: 0.1.0
  status: active
---
Input: a concept to explain, and optionally who the reader is.

1. Classify the input. If it is an existing text to make easier to read, name `language-simplify-prose` and stop. If the user wants to settle what a term means in the project, name `language-define-term` and stop. If the user needs to know how an area of code works, name `inquiry-explore-codebase` and stop. Done when the input is one concept to explain.
2. Find the reader: what they already know, and why they need the concept. If the user does not say, assume a capable reader who is new to the field, and say so in one line. Read the project's Glossary if it has one. Done when the reader is stated.
3. List the terms the explanation needs. Order them so that each term uses only terms before it and words the reader knows. Done when no term depends on a term after it.
4. Write the explanation. Start with the problem that the concept solves, in one or two sentences. Then define each term in the order of step 3, in plain words, each with one concrete example. Then show how the parts work together, and end with one common misunderstanding and its correction. Done when every term is defined before its first use.
5. Check the explanation as the reader. Mark each technical word that is not defined before its first use and that the reader does not know, and define it or remove it. Done when no such word remains.
6. Deliver the explanation. End with one line that offers more depth on any one term. Done when the explanation is delivered.
