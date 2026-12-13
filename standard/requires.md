# Cross-skill references

## Intent

A skill that refers to another skill declares it in `metadata.requires`. These rules keep every declared target real, keep the graph free of cycles, and make sure no reference goes undeclared.

## Rules

<!-- generated:rules REQ -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [REQ-001](#req-001) | error | claude-code | Every skill in `metadata.requires` exists in the Collection. |
| [REQ-002](#req-002) | error | claude-code | The `requires` graph has no cycle. |
| [REQ-003](#req-003) | error | claude-code | Every `isakhauge-skills:<name>` reference in a skill's markdown is declared in its `metadata.requires`. |
<!-- /generated -->

## Rationale

<!-- generated:rationale REQ -->
### REQ-001

Every skill in `metadata.requires` exists in the Collection.

A reference to a skill that does not exist fails at run time, after the agent has started the job (spec section 4).

### REQ-002

The `requires` graph has no cycle.

Skills that require each other in a loop have no order to load or build in, and usually mean one job split badly (spec section 4).

### REQ-003

Every `isakhauge-skills:<name>` reference in a skill's markdown is declared in its `metadata.requires`.

Declared references are what the Linter checks and what the Portable Export rewrites; an undeclared one escapes both (spec section 4).
<!-- /generated -->

## Examples

<!-- generated:examples REQ -->
### REQ-001 examples

- Passes: target exists.
- Fails: target missing.

Failing example, `skills/a-skill/SKILL.md`:

```text
---
name: "a-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Do the job.
```

### REQ-002 examples

- Passes: a chain.
- Fails: two skills.
- Fails: three skills.

Failing example, `skills/b-skill/SKILL.md`:

```text
---
name: "b-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Do the job.
```

### REQ-003 examples

- Passes: declared.
- Passes: an eval prompt is input, not a reference.
- Fails: undeclared, in the body.
- Fails: undeclared, in a reference.

Failing example, `skills/b-skill/SKILL.md`:

```text
---
name: "b-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Do the job.
```
<!-- /generated -->
