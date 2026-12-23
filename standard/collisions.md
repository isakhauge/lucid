# Collisions

## Intent

The agent picks a skill from its description alone, so two skills that answer the same request split their triggers. These rules flag such pairs from shared trigger terms and near-duplicate names, let different closed-list verbs veto the flag, and ask each flagged skill to name the other in a "Not for …, see <sibling>" clause. `harness collisions` lists every pair and adds a similarity score from a pinned local embedding model.

## Rules

<!-- generated:rules COLL -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [COLL-001](#coll-001) | error | claude-code | Two skills that share 2 or more trigger terms, or whose names are 2 edits or fewer apart, each carry a "Not for …, see <other>" clause. Different verbs in their names veto the flag, and so does a pair of a Front Door and a skill whose name starts with it. The names of Front Doors are no trigger terms. |
| [COLL-002](#coll-002) | warning | claude-code | A "Not for …, see <sibling>" clause names a skill that exists and that the collision rule flags. |
<!-- /generated -->

## Rationale

<!-- generated:rationale COLL -->
### COLL-001

Two skills that share 2 or more trigger terms, or whose names are 2 edits or fewer apart, each carry a "Not for …, see <other>" clause. Different verbs in their names veto the flag, and so does a pair of a Front Door and a skill whose name starts with it. The names of Front Doors are no trigger terms.

The agent picks a skill from its description alone; two descriptions that answer the same request split the triggers between them. A Not-for clause sends each request to one skill (spec sections 3.5 and 8.9).

### COLL-002

A "Not for …, see <sibling>" clause names a skill that exists and that the collision rule flags.

A Not-for clause spends description budget; it belongs only where the collision rule flags a sibling (spec section 3.5).
<!-- /generated -->

## Examples

<!-- generated:examples COLL -->
### COLL-001 examples

- Passes: shared terms, with Not-for clauses both ways.
- Passes: shared terms, vetoed by different verbs.
- Passes: a Front Door and a skill of its Skill Domain.
- Passes: Internal Skills claim no trigger.
- Passes: unrelated triggers.
- Fails: shared trigger terms, same verb.
- Fails: names within two edits.
- Fails: a Not-for clause on one side only.

Failing example, `skills/b-compress-notes/SKILL.md`:

```text
---
name: "b-compress-notes"
description: "Compresses notes. Use when meeting notes are too long, or when a design doc needs a su…
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### COLL-002 examples

- Passes: a flagged sibling.
- Fails: an unflagged sibling.
- Fails: a sibling that does not exist.

Failing example, `skills/a-diagnose-bug/SKILL.md`:

```text
---
name: "a-diagnose-bug"
description: "Diagnoses a bug."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
