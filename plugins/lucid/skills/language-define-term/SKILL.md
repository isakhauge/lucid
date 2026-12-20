---
name: language-define-term
description: Defines a term as a Glossary entry. Internal to lucid:language.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a settled Glossary entry with _Avoid_ aliases and flagged conflicts
  version: 0.3.0
  status: active
---
Input: a term, and optionally the meaning the user has in mind.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If the user has a concept and needs a name for it, or the input is text to shorten or to make easier to read, say so and stop: the Front Door routes the request. Done when the input is a term to define.
2. Find the Glossary: `GLOSSARY.md` at the repo root, or the file the project uses for its terms, such as `CONTEXT.md` or `docs/glossary.md`. If there is none, ask the user where it goes, and offer `GLOSSARY.md` at the root. Done when you know the file, or the user chose a new one.
3. Read the Glossary. Note its sections and the form of an entry. In this form, a `**Term**:` line opens an entry, the next line defines it, and an `_Avoid_:` line lists its aliases. Done when you know where the term fits.
4. Collect the uses. Search the repo for the term and for words that might mean the same thing, and read each use in context. Done when you have a list of the meanings in use, with one file for each.
5. Settle the meaning. Write one or two sentences that say what the term is, and how it differs from its nearest neighbor in the Glossary. Describe what it is, not how to use it. If the uses disagree, or disagree with the user's meaning, show the user the meanings side by side and ask which one holds, one question at a time. Done when one meaning stands and the user did not object to it.
6. Choose the aliases. List the other words in use for the same meaning, and put each on the `_Avoid_:` line. Leave out everyday words that also have other meanings in the project. Done when every alias names only this meaning.
7. Flag the conflicts. A conflict is an existing entry with an overlapping meaning, an alias that is already another entry's term, or the new term already on another entry's `_Avoid_:` line. Show each one to the user, and change no other entry unless the user agrees. If an existing entry already holds the meaning, recommend that term, write nothing, and skip to step 9. If the Glossary has a section for flagged ambiguities, add a line there for each conflict the user resolved. Done when every conflict is shown, and each is resolved or left open by the user.
8. Write the entry into the right section of the Glossary, in its form. Done when the entry is in the file.
9. Report the entry, or the existing term you recommended instead, the conflicts and how each was resolved, and the number of files that still use an avoided alias. Change none of those files. Done when the report is given.
