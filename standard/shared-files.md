# Shared Files

## Intent

A Shared File is written once in `shared/` and vendored into each skill that needs it as a committed copy. These rules keep every copy identical to its source, so a fix in one place reaches every consumer through `harness vendor`.

## Rules

<!-- generated:rules SHARE -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [SHARE-001](#share-001) | error | claude-code | A vendored copy matches its Shared File exactly, at the same path under the skill, and its source exists. |
| [SHARE-002](#share-002) | error | claude-code | A Shared File sits under `shared/references\|scripts\|assets/` and is a type that can carry the generated-from header. |
| [SHARE-003](#share-003) | warning | claude-code | Every Shared File is vendored into at least one skill. |
<!-- /generated -->

## Rationale

<!-- generated:rationale SHARE -->
### SHARE-001

A vendored copy matches its Shared File exactly, at the same path under the skill, and its source exists.

A Shared File is written once; a copy edited in place drifts from the source and from every other copy. Edit `shared/`, then run `harness vendor` (spec section 4).

### SHARE-002

A Shared File sits under `shared/references|scripts|assets/` and is a type that can carry the generated-from header.

The path under shared/ is the path in every consumer, and the header is how the Linter finds and checks each copy (spec section 4).

### SHARE-003

Every Shared File is vendored into at least one skill.

A Shared File exists to be reused; one that no skill uses is dead weight or a missed `harness vendor` (spec section 4).
<!-- /generated -->

## Examples

<!-- generated:examples SHARE -->
### SHARE-001 examples

- Passes: copy in sync.
- Fails: copy edited.
- Fails: source missing.
- Fails: copy at another path.

Failing example, `skills/a-skill/references/guide.md`:

```text
 <!-- generated-from: shared/references/guide.md by `harness vendor`. Edit the source, then run `harn…
# Guide

Read the steps in order.
One more line.
```

### SHARE-002 examples

- Passes: a reference.
- Fails: outside the three parts.
- Fails: a type with no comment syntax.

Failing example, `shared/guide.md`:

```text
# Guide

Read the steps in order.
```

### SHARE-003 examples

- Passes: used once.
- Fails: unused.

Failing example, `skills/a-skill/SKILL.md`:

```text
---
name: "a-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
