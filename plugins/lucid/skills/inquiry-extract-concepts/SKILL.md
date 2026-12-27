---
name: inquiry-extract-concepts
description: Extracts concepts. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a list of the concepts that existing material holds, each with its evidence
  version: 0.2.2
  status: active
  requires: lucid:workspace
---
## North star

The list shows what the material relies on, no more than it says, and anyone can find each claim in its source.

## Moves

Input: material that exists, such as documents, transcripts, code or data, and optionally the question the concepts must serve.

1. Check the input. If it is not existing material whose concepts the user wants listed, say what it is instead and stop: the Front Door routes the request. Done when the input is material to read.
2. If a Mission for this work is open in this session, or the request names one or goes on with earlier work, Delegate to `lucid:workspace` to resume it. Then set the scope: which material counts, and what the list is for. Take the purpose from the request, or state the one you assume. If the material is too large to read in full, choose a sample that covers each kind of source, and name what you left out. Done when the sources are listed and the purpose is one sentence.
3. Read the sources and collect candidates: recurring nouns, defined terms, types, tables and fields, states, roles, events and rules. Include an idea that the material relies on and never names. Record where each one occurs. Done when every source is read and each candidate has a location.
4. Turn the candidates into Concepts with the tests in [the concept list reference](references/concept-list.md), which you read now. Merge synonyms, split words that carry two meanings, and drop words that no rule or decision depends on. Judge by what the material relies on, because a frequent word can be unimportant and a rare one central. Done when each candidate is kept, merged, split or dropped.
5. Write an entry for each kept Concept in the reference's form. Done when every entry has one meaning and evidence you read, and every name, example or claim that is not in the material carries its mark.
6. Check the list claim by claim. For each meaning, boundary and relation, point to the words in the material that say it. Mark a claim that has none "(inferred)", and correct one that says more than its source or turns it around: "each order has one buyer" does not say that a buyer has one order. Done when every claim is backed by the material or marked.
7. Report the purpose, the sources read and left out, the entries, the conflicts, the open questions that only a person can answer, and the merged and dropped candidates in one line each. Save the same report to the Workflow File `concepts-<domain>.md` through `lucid:workspace`, when the rule on saving below asks for it. Done when the reply holds all of them, and so does the Workflow File, if one is saved.

## Invariants

- Take each meaning from the material, and put what it does not say under open questions.
- Mark a claim that the material does not back "(inferred)".
- Name the sources that you left out.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

A list of the concepts that existing material holds, each with one meaning and its evidence, with the purpose, the sources read and left out, the conflicts, the open questions, and the merged and dropped candidates. Stop when the reply holds all of them, and so does the Workflow File, if one is saved.
