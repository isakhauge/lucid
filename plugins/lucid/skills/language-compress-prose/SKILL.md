---
name: language-compress-prose
description: Compresses prose. Internal to lucid:language.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: denser text with no fact lost
  version: 0.6.1
  status: active
  requires: lucid:git lucid:workspace
---
## North star

The text is as dense as its reader can still read, and every fact of the source survives with its meaning, conditions and strength intact.

## Moves

Input: a text, or the path of a file that holds it. An optional target density, such as "half the length" or "terse fragments".

1. Check the input. If it asks for text that second-language readers can follow, what a term means, or a new name, say so and stop: the Front Door routes the request. Done when the input is a text to compress.
2. Read [the compression procedure](references/compression.md) and do pass 1: list the facts. Steps 3 and 4 do passes 2 and 3. Done when the fact list exists.
3. Compress the text to the target density. With no target, compress as far as the reader can still read: terse fragments for steps followed in order, full sentences for reasoning. Done when pass 2 of the procedure is applied.
4. Check every fact of the list against the result, and put back any fact that is missing or changed. Done when every fact is present with its conditions and negations, and each claim is as strong, in the same tense and about the same group as in the source.
5. Deliver. If the input was a file, settle its checkout as [the worktree reference](references/worktrees.md) says, and make a new worktree now if one is needed. Rewrite the file there, commit as that reference says, through `lucid:git`, and give the full path and the branch. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Otherwise reply with the compressed text. Done when the text is delivered, followed by one line with the word counts, the ratio and "facts kept: N of N".

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.
- Follow [the compression procedure](references/compression.md): its three passes, its cut order and its list of what to keep exactly.
- The text is followed by one line with the word counts, the ratio and "facts kept: N of N".

## Definition of done

The compressed text, in the file or the reply, with every fact of the list present, followed by the one-line count. Stop when it is delivered.

## Failure modes

- **Softened claim**: "may have lowered" becomes "lowers". Fix: in pass 3, check strength, tense and scope, not only presence.
- **Lost negation or condition**: "only when" or "not" cut as filler. Fix: in pass 1, list each as its own fact.
