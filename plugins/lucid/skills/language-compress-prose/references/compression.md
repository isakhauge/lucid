<!-- generated-from: shared/references/compression.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Compression

Compression raises the density of a text and loses no fact. It has three passes: list the facts, compress, then check the facts against the result. The check is the part that makes it safe, so never skip it.

## Facts

A fact is anything a reader could act on or lose by its absence:

- a claim, a cause or a result;
- the strength of a claim (`may`, `probably`, `in our tests`), its tense, and its scope: the group, the place or the period it holds for;
- a number with its unit, a date, a name, a version;
- a condition ("if …", "only when …", "except …") and the action it governs;
- a negation ("not", "never", "no", "only");
- a command, a path, an identifier, an error message, a quotation, a link;
- a warning about data loss, security or an action that cannot be undone;
- the order of steps, when order matters.

## Pass 1: list the facts

Number the facts of the source in a list, one fact on each line, in the source's order. Done when every sentence of the source maps to at least one fact or is marked as filler.

## Pass 2: compress

Apply these cuts, in this order:

1. Cut what carries no fact: preamble, restated questions, closing summaries, intensifiers ("very", "really") and filler phrases. Cut a hedge only when it repeats another (`might possibly` becomes `might`) or carries no doubt (`it should be noted that`).
2. Cut repetition. Keep each fact once, at the place where the reader needs it.
3. Merge sentences that share a subject. Turn three or more parallel items into a list.
4. Replace a phrase with one word when one word means the same: "in the event that" becomes "if", "is able to" becomes "can".
5. Prefer the active voice and a verb over a noun made from a verb: "configure", not "perform the configuration of".

Keep these exactly as they are: code, commands, paths, identifiers, numbers with units, error messages, quotations, links and every term of the text's Glossary. Keep one name for one thing: do not swap a term for a synonym to save a word.

Stop at the density the reader can still read. Steps that a reader follows in order can be terse fragments. Text that explains a judgment keeps full sentences and its connecting words ("because", "so", "unless").

## Pass 3: check

Go through the fact list and find each fact in the compressed text. Done when every fact is present with the same meaning, the same conditions, the same negations, and the same strength, tense and scope. "May have lowered pain in 100 adults" does not become "lowers pain": a finding is neither a general rule nor advice. If a fact is missing or changed, put it back, even if the text grows.

Then count the words of the source and of the result, and give the ratio (for example "412 → 168 words, 2.5x"). A ratio is only a measure. The facts decide.
