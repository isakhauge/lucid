# Body template

Every skill body follows one template. This file gives its sections and how to fill each one.

## Sections

Exact H2 headings, in this order. A section that appears is in this order, and the four required ones always appear.

| Section | Required | Content |
|---|---|---|
| `## North star` | yes | One sentence: success as an outcome, not an activity. It leads the body. |
| `## Terms` | no | Only words this skill uses with a local meaning, each with a short definition. Leading Words are in italics. A word that two or more skills use goes to the Glossary. |
| `## Principles` | no | Declarative stances, each with its reason, for cases no step foresaw. |
| `## Moves` | yes | Opens with the `Input: …` line and its check. Shaped by the Task Type, as the next part says. |
| `## Invariants` | yes | Hard constraints, kept verbatim: file paths, tool names, output formats, schemas, naming, never and always rules, safety limits, the question lines, and pointers to shared rules such as the secrets rule. When in doubt, it is an invariant. |
| `## Definition of done` | yes | Gives the output's shape, contents and quality bar, then the stop signal. |
| `## Failure modes` | no | 3 to 6 named failures, each with its fix. |
| `## Boundaries` | no | Each adjacent case, described by the neighbor's job and never by its name. The move is always to stop and hand back to the Front Door. |

There is no `## Identity` section, no role line and no "You are…". A Front Door has no H1. An Internal Skill opens with one, its name, because it has no frontmatter.

## Moves by Task Type

- `sequential`: numbered steps, each ending in "Done when …". Terse fragments are allowed.
- `judgment`: a toolkit of named moves, in full sentences. Give order only where it matters, as one line, such as "Restate first and Report last." No step ends in "Done when …": that content goes to Invariants and Definition of done.
- `mixed`: the ordered part as numbered steps, each ending in "Done when …", and the rest as a toolkit, in full sentences.

An Internal Skill's Moves first check the input. When it fits another skill's job, they say so and stop: the Front Door routes the request.

## Questions to the user

A skill that asks the user something has one of these two under Invariants.

When an answer can lead to something deleted, paid, published or sent, or to a change that is hard to undo, link the question rule. If the Front Door has no copy of `shared/references/questions.md` yet, copy it there and run `bun run skills sync`:

```markdown
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
```

Otherwise, use these lines word for word, and do not link the file, because each link costs another read:

```markdown
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
```

A Front Door takes only the first line. So does a body near its size limit whose moves already say what each question holds.

Every Front Door also has this line under Invariants, word for word:

```markdown
- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
```

## Saving a result

A plan, tickets, research and the log of an exploration are always saved, because a later step needs them. A job that can take long saves what it has while it runs, and not only at the end: its move says from when, so that a small job still leaves no file. A skill whose result is complete in its reply, such as a diagnosis, saves only for a reason. It has this line under Invariants, word for word, and its step says "when the rule on saving below asks for it":

```markdown
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.
```

## Front Doors

A Front Door with one job does it itself: it has no routing table, its body is that of an Internal Skill, and its `Input: …` line says what to do when the request does not fit. This saves the agent a file. Any other Front Door uses a slim body: North star, Moves, Invariants, Definition of done and Boundaries. Moves holds the `Input: …` line, the routing table, then the Match, Delegate and Compose steps. Match says what to do when no row fits: say in one line that this skill does not cover the request, then, when it came from the user, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Its `Input: …` line ends with these sentences, word for word, unless the Front Door has an answer of its own for a user who only names the skill:

```markdown
With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.
```

Its Boundaries name the neighbors' jobs, and end by saying that these fit no row. The body stays under about 1,200 tokens.

Its description has up to three parts:

1. Its Identity Hook, from its own entry in `GLOSSARY.md`, written plain, then a definition of intent in terms of art.
2. One `Use when …` clause, within the first 300 characters, that names every branch of its routing table. The main Front Door need not name the jobs of an extra one.
3. `Not for …, see <sibling>.`, only when requests go to a sibling by mistake and rewording the trigger does not clear it.

Aim for about 240 characters, at most 300. The hook is the only image: nothing in the sentence starts a second one.

## Register

- Principles: declarative stances, each with its reason.
- Moves, Invariants and Definition of done: dense imperative.
- No emphasis words and no filler.
- Prefer a word that the model already knows to a phrase that describes the same thing: _seam_ says in one word where a test attaches. If the word has a wider meaning elsewhere, say once what it means here. In text for the user, use it only if they know it.
- Cut each sentence that does nothing: without it, an agent would act the same. In doubt, keep it, because only runs with and without it can tell.

## Size

- Say each rule once: an invariant or the Definition of done points to a step instead of repeating it.
- A rewrite grows to about 1.5× the old body's tokens or less, unless the old body was too thin to steer. Trim the optional sections first.
- Move detail to `references/` before the body passes 2,500 tokens.

## Rewriting a body that predates the template

1. List every invariant of the old body before you write: links, paths, backticked names, commands, output formats, and never and always rules. The list is the contract.
2. Write the new body in the template, whole.
3. Check that each item of the list is in the new body, and name each one you cut, with the reason.
4. Keep bundled files (`references/`, `scripts/`, `assets/`) at their paths, unedited.
