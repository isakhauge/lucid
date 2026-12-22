<!-- generated-from: shared/references/questions.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Questions to the user

How a skill asks when it needs an answer from the user.

## Where

Ask in the platform's question dialog. In Claude Code that is the `AskUserQuestion` tool. If the platform has none, ask in plain text at the end of the reply, in the form below. A subagent gives its question back to the session that started it.

Two kinds stay in plain text, also where a dialog exists:

- An open question, whose answer is in the user's own words: what happened, how they work, what a thing means to them. Options would put an answer in their mouth.
- A closing offer that needs no answer now, such as a next step.

## Form

- Ask one thing in each question. Put questions in the same dialog only when no answer depends on another, at most four.
- Make the dialog enough to answer from, because the user may see nothing else. Name in the question what it is about and the fact it rests on: the branch, the file, the number, the two readings. If the user has to judge a long text first, such as a list or a draft, show it in the reply, and sum it up in the question.
- Give two to four options, each one a real answer. Put the one you recommend first, and mark it "(Recommended)". If nothing speaks for one of them, recommend none and say so.
- Say with each option what follows from it: what you do next, what it costs, what it rules out.
- Add no option for "something else" where the dialog offers a free answer by itself.

In plain text, use the same parts:

```markdown
**<the question, with what it is about>**
- Recommended: <an answer>. <What follows from it, and why you recommend it.>
- Or: <another answer>. <What follows from it.>
```

## After the question

Wait for the answer. A dialog that was closed or left open is no answer, and no yes: do nothing that waited for it, and say what is still open.

Before a step that deletes, pays, publishes or cannot be undone, the question names exactly what it touches.
