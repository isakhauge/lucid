---
name: language-name-concept
description: Names a concept, a feature, a module, a command, a file or a term, and checks each candidate name against the Glossary, against the names already in use in the project, and against the words that readers of the text know, and checks each candidate name against the Glossary, against the names already in use in the project, and against the words that readers of the text know, and checks each candidate name against the Glossary, against the names already in use in the project, and against the words that readers of the text know, and checks each candidate name against the Glossary, against the names already in use in the project, and against the words that readers of the text know, and checks each candidate name against the Glossary, against the names already in use in the project, and against the words that readers of the text know, and checks each candidate name against the Glossary, against the names already in use in the project, and against the words that readers of the text know. Internal to lucid:language.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: candidate names, checked against the Glossary
  version: 0.4.1
  status: active
---
## North star

The user has one name they can adopt at once, because it is clear, free in this project and backed by a reason, or knows that the project already has one.

## Principles

- An existing term beats a new one. A second name for the same concept splits every later search and discussion.
- The project's own words come first, because its readers already know them.
- A name is read far more often than it is defined, so it must carry its meaning in a sentence without its definition.

## Moves

Input: a concept that needs a name, or a name to check for a concept. Check it first. If the concept has a name and the user wants its meaning settled, or the input is text to shorten or to make easier to read, say so and stop: the Front Door routes the request.

State and Look up first, and Recommend last.

- **State** the concept in one sentence: what it is, and what it is not, against its nearest neighbor.
- **Look up** what exists. Read the Glossary (`GLOSSARY.md`, or the file the project uses for its terms) and the names already in the code near the concept. Note every term and `_Avoid_` alias that is close in meaning. If an existing term already means the concept, say so and go to Recommend with that term.
- **Propose** five to eight candidates, from the project's own vocabulary first, then plain words. Prefer short, concrete names that a reader can say aloud.
- **Check** each candidate, and give it a verdict, keep, flag or drop, with one reason:
  - It is not an existing term, and not on any `_Avoid_:` line.
  - It has no other meaning in the project that a reader could confuse with this one.
  - It reads well in a sentence and as an identifier in the project's code style.
- **Recommend** one name, with the reason, and end by offering to settle it as a Glossary entry.

## Invariants

- Write no abbreviations as candidates.
- Every candidate has a verdict, keep, flag or drop, with one reason.
- Recommend exactly one name.
- Offer the Glossary entry; do not write it.

## Definition of done

One reply with the concept sentence, the recommendation with its reason, the candidate table with each verdict and reason, and the offer of a Glossary entry. When an existing term already means the concept, the reply has no table. Stop when the reply is given.
