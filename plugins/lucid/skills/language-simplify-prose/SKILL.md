---
name: language-simplify-prose
description: Simplifies text for second-language readers. Internal to lucid:language.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: existing text rewritten for second-language readers, with its meaning kept
  version: 0.4.0
  status: active
---
Input: a text, or the path of a file that holds it.

1. Check the input. If it names a concept to explain rather than a text to rewrite, asks for a shorter text with every fact kept, or asks what a term means or for a new name, say so and stop: the Front Door routes the request. Done when the input is an existing text to simplify.
2. List the facts of the text: every claim, number, name, condition, negation, command, path and warning, one on each line. Note with each claim how strong it is (`may`, `probably`), its tense, and the group, place or period it holds for. Write a fact that depends on a condition with the condition first, as "If A, then B", whatever the order in the source. Done when every sentence maps to at least one fact, or is marked as filler.
3. Read [the plain English rules](references/plain-english.md), and read the project's Glossary if it has one. Done when you know the rules and the terms to keep.
4. Rewrite the text by those rules. Split long sentences, use the active voice and common words, and turn parallel items into lists. Open every sentence that has a condition with that condition: "If A, do B." A limit on a permission is a condition too: "only if", "only after" and "as long as" all become an "If" at the start. Give a long text short subheadings. Explain each term that is new to the reader where it first appears, in the same sentence or the next one, and not in a list at the end. Keep the term itself as it is written. Let the text grow where it needs to. Done when every sentence follows the rules.
5. Check every fact of the list against the result. Put back any fact that is missing, and restore any condition, negation, strength, tense or scope that changed. A finding does not become a general rule or advice. Then read each sentence that holds a condition (`if`, `only if`, `unless`, `when`): the condition opens the sentence. Where an action comes first, as in "You can do this, but only if that is true", turn the sentence around. Done when every fact is present with the same meaning, and every condition opens its sentence.
6. Deliver. If the input was a file, rewrite that file. Otherwise reply with the simplified text, and leave the list of facts out of the reply. Done when the text is delivered, followed by one line that lists the terms you explained and says "facts kept: N of N".
