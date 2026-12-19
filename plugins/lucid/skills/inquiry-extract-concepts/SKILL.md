---
name: inquiry-extract-concepts
description: Extracts concepts from text, code or data. Only loaded when Delegated by lucid:inquiry; not for direct use.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a list of the concepts that existing material holds, each with its evidence
  version: 0.1.0
  status: active
---
Input: material that exists, such as documents, transcripts, code or data, and optionally the question the concepts must serve.

1. Check the input. If the knowledge sits in a person's head and not in the material, or the user wants to know how code runs, wants one term defined or wants a name for a concept, say so and stop: the Front Door routes the request. Done when the input is material to read.
2. Read [the workflow file reference](references/workflow-files.md), and resume the material's workflow if one is saved. Then set the scope: which material counts, and what the list is for. Take the purpose from the request, or state the one you assume. If the material is too large to read in full, choose a sample that covers each kind of source, and name what you left out. Done when the sources are listed and the purpose is one sentence.
3. Read the sources and collect candidates: recurring nouns, defined terms, types, tables and fields, states, roles, events and rules. Include an idea that the material relies on and never names. Record where each one occurs. Done when every source is read and each candidate has a location.
4. Turn the candidates into Concepts with the tests in [the concept list reference](references/concept-list.md), which you read now. Merge synonyms, split words that carry two meanings, and drop words that no rule or decision depends on. Judge by what the material relies on, because a frequent word can be unimportant and a rare one central. Done when each candidate is kept, merged, split or dropped.
5. Write an entry for each kept Concept in the reference's form. Take the meaning from the material, and put what it does not say under open questions. Done when every entry has one meaning and evidence you read, and every name, example or claim that is not in the material carries its mark.
6. Check the list claim by claim. For each meaning, boundary and relation, point to the words in the material that say it. Mark a claim that has none "(inferred)", and correct one that says more than its source or turns it around: "each order has one buyer" does not say that a buyer has one order. Done when every claim is backed by the material or marked.
7. Report the purpose, the sources read and left out, the entries, the conflicts, the open questions that only a person can answer, and the merged and dropped candidates in one line each. Save the same report to the Workflow File `concepts-<domain>.md`. Done when the reply and the file hold all of them.
