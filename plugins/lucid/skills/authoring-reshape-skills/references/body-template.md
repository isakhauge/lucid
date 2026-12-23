<!-- generated-from: shared/references/body-template.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Body template

Every skill body follows one template (`BODY-004`). This file gives its sections and how to fill each one.

## Sections

Exact H2 headings, in this order. A section that appears is in this order, and the four required ones always appear.

| Section | Required | Content |
|---|---|---|
| `## North star` | yes | One sentence: success as an outcome, not an activity. It leads the body. |
| `## Terms` | no | Only words this skill uses with a local meaning, each with a short definition. Leading Words are in italics. A word that two or more skills use goes to the Glossary (`GLOS-002`). |
| `## Principles` | no | Declarative stances, each with its reason, for cases no step foresaw. |
| `## Moves` | yes | Opens with the `Input: …` line and its check. Shaped by `metadata.task-type`, as the next part says. |
| `## Invariants` | yes | Hard constraints, kept verbatim: file paths, tool names, output formats, schemas, naming, never and always rules, safety limits, and pointers to shared rules such as the question rule and the secrets rule. When in doubt, it is an invariant. |
| `## Definition of done` | yes | Expands `metadata.deliverable` and agrees with it. Gives the output's shape, contents and quality bar, then the stop signal. |
| `## Failure modes` | no | 3 to 6 named failures, each with its fix. |
| `## Boundaries` | no | Each adjacent case, described by the neighbor's job and never by its name. The move is always to stop and hand back to the Front Door. |

There is no `## Identity` section, no role line and no "You are…". No H1 restates the skill's name.

## Moves by Task Type

- `sequential`: numbered steps, each ending in "Done when …". Terse fragments are allowed.
- `judgment`: a toolkit of named moves, in full sentences. Give order only where it matters, as one line, such as "Restate first and Report last." No step ends in "Done when …": that content goes to Invariants and Definition of done.
- `mixed`: the ordered part as numbered steps, each ending in "Done when …", and the rest as a toolkit, in full sentences.

An Internal Skill's Moves first check the input. When it fits another skill's job, they say so and stop: the Front Door routes the request.

## Front Doors

A Front Door uses a slim body: North star, Moves, Invariants, Definition of done and Boundaries. Moves holds the `Input: …` line, the routing table, then the Match, Delegate and Compose steps. Match says what to do when no row fits: say in one line that this command does not cover the request, then, when it came from the user, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Its Boundaries name the neighbors' jobs, and end by saying that these fit no row. The body stays under 1,200 tokens (`SIZE-006`).

Its description follows `FM-006`:

1. The Skill Domain's Identity Hook, from the Domain's entry in `GLOSSARY.md`, written plain, then a definition of intent in terms of art.
2. One `Use when …` clause, within the first 300 characters, that names every branch of the Skill Domain.
3. `Not for …, see lucid:<sibling>.`, only when `bun run harness collisions` flags a sibling and rewording the trigger does not clear it.

Aim for about 240 characters, at most 300 (`FM-010`). Do not open with a `taxonomy.yaml` verb (`FM-011`). The hook is the only image: nothing in the sentence starts a second one.

## Register

- Principles: declarative stances, each with its reason.
- Moves, Invariants and Definition of done: dense imperative.
- No emphasis words and no filler.

## Size

- Say each rule once: an invariant or the Definition of done points to a step instead of repeating it.
- A rewrite grows to about 1.5× the old body's tokens or less, unless the old body was too thin to steer. Trim the optional sections first.
- Move detail to `references/` before the body passes 2,500 tokens (`SIZE-001`).

## Rewriting a body that predates the template

1. List every invariant of the old body before you write: links, paths, backticked names, commands, output formats, and never and always rules. The list is the contract.
2. Write the new body in the template, whole.
3. Check that each item of the list is in the new body, and name each one you cut, with the reason.
4. Keep bundled files (`references/`, `scripts/`, `assets/`) at their paths, unedited.
