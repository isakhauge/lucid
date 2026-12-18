# Metadata

## Intent

All Plugin data lives in `metadata`, as a closed set of string keys. These rules keep that data complete and well formed, so the Harness can sort skills by Task Type, status and version, and follow the references between them. A skill's Skill Domain comes from its name, not from `metadata`.

## Rules

<!-- generated:rules META -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [META-001](#meta-001) | error | claude-code, portable | `metadata` uses only the Plugin's closed key set, and holds the required keys `task-type`, `deliverable`, `version` and `status`. |
| [META-002](#meta-002) | error | claude-code, portable | `metadata` values are well formed: `task-type` and `status` from their lists, `version` SemVer, `deliverable` one line. |
| [META-003](#meta-003) | error | claude-code | A `deprecated` skill names its `successor` (a skill name or `none`); only a deprecated skill has one. |
| [META-005](#meta-005) | error | claude-code | `metadata.requires` is a space-separated list of `lucid:<name>` references, without duplicates or self-references. |
| [META-006](#meta-006) | error | claude-code | A `scoped` skill's body is one line: its deliverable and, for an Internal Skill, its planned row; a skill with another status has a written body. |
<!-- /generated -->

## Rationale

<!-- generated:rationale META -->
### META-001

`metadata` uses only the Plugin's closed key set, and holds the required keys `task-type`, `deliverable`, `version` and `status`.

All Plugin data lives in one closed mapping, so every skill can be read, checked and exported the same way (spec section 3.3).

### META-002

`metadata` values are well formed: `task-type` and `status` from their lists, `version` SemVer, `deliverable` one line.

The Harness computes releases, routing and density budgets from these values (spec sections 3.3, 6, 13).

### META-003

A `deprecated` skill names its `successor` (a skill name or `none`); only a deprecated skill has one.

Retirement leaves a redirect, so users of a deprecated skill find its replacement (spec section 13.4).

### META-005

`metadata.requires` is a space-separated list of `lucid:<name>` references, without duplicates or self-references.

Cross-skill references are declared so the Linter can check them; metadata values must be strings in the open standard (spec section 4).

### META-006

A `scoped` skill's body is one line: its deliverable and, for an Internal Skill, its planned row; a skill with another status has a written body.

A Skill Brief is a stub SKILL.md: its status must match its body, so a stub never ships (spec section 12.3).
<!-- /generated -->

## Examples

<!-- generated:examples META -->
### META-001 examples

- Passes: required keys only.
- Fails: no metadata.
- Fails: missing version.
- Fails: unknown key.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Only loaded when Delegated by lucid:fixture; not for direct use."
user-invocable: false
---
1. Write the fixture. Done when the file exists.
```

### META-002 examples

- Passes: well-formed values.
- Fails: unknown task type.
- Fails: unknown status.
- Fails: version not SemVer.
- Fails: deliverable on two lines.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Only loaded when Delegated by lucid:fixture; not for direct use."
user-invocable: false
metadata: {"task-type":"creative","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### META-003 examples

- Passes: active, no successor.
- Passes: deprecated with successor.
- Fails: deprecated without successor.
- Fails: successor on an active skill.
- Fails: successor not a name.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Only loaded when Delegated by lucid:fixture; not for direct use."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"deprecated"…
---
1. Write the fixture. Done when the file exists.
```

### META-005 examples

- Passes: one declared reference.
- Fails: bare name.
- Fails: self-reference.
- Fails: duplicate.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Only loaded when Delegated by lucid:fixture; not for direct use."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active","re…
---
1. Write the fixture. Done when the file exists.
```

### META-006 examples

- Passes: scoped stub.
- Passes: active with a body.
- Fails: scoped with a full body.
- Fails: active with an empty body.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Only loaded when Delegated by lucid:fixture; not for direct use."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"scoped"}
---
A fixture.

1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
