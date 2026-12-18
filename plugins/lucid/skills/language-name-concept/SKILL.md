---
name: language-name-concept
description: Names a concept that fits the Glossary. Only loaded when Delegated by lucid:language; not for direct use.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: candidate names, checked against the Glossary
  version: 0.2.0
  status: active
---
Input: a concept that needs a name, or a name to check for a concept.

1. Check the input. If the concept has a name and the user wants its meaning settled, or the input is text to shorten or to make easier to read, say so and stop: the Front Door routes the request. Done when the input is a concept to name.
2. State the concept in one sentence: what it is, and what it is not, against its nearest neighbor. Done when the sentence is written.
3. Read the Glossary (`GLOSSARY.md`, or the file the project uses for its terms) and the names already in the code near the concept. Done when you know every term and `_Avoid_` alias that is close in meaning.
4. If an existing term already means the concept, say so, recommend that term, and skip to step 7. Done when you know whether the concept is new.
5. Write five to eight candidates. Take words from the project's own vocabulary first, then plain words. Prefer short, concrete names that a reader can say aloud, and write no abbreviations. Done when the candidates are listed.
6. Check each candidate:
   - It is not an existing term, and not on any `_Avoid_:` line.
   - It has no other meaning in the project that a reader could confuse with this one.
   - It reads well in a sentence and as an identifier in the project's code style.

   Done when each candidate has a verdict: keep, flag or drop, with one reason.
7. Recommend one name, with the reason, and end by offering to settle it as a Glossary entry. Done when the reply holds the concept sentence, the recommendation, and the candidate table, with each verdict and reason, when steps 5 and 6 ran.
