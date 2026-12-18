# Internal Skills

## Intent

An [Internal Skill](../GLOSSARY.md#plugin) is reached only when a skill of its own Skill Domain Delegates to it. These rules hide it from the menu, keep it Delegable, and retire it once nothing Delegates to it. Isolation is soft: the agent still reads its description, so [FM-009](frontmatter.md#fm-009) and an Eval guard against direct loads. See [ADR 0007](../docs/adr/0007-front-doors-delegate-to-internal-skills.md).

## Rules

<!-- generated:rules INT -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [INT-001](#int-001) | error | claude-code | An Internal Skill sets `user-invocable: false` and does not set `disable-model-invocation: true`. |
| [INT-002](#int-002) | error | claude-code | An active Internal Skill is Delegated to by at least one skill of its own Skill Domain, which names it as `lucid:<name>`. |
<!-- /generated -->

## Rationale

<!-- generated:rationale INT -->
### INT-001

An Internal Skill sets `user-invocable: false` and does not set `disable-model-invocation: true`.

Users reach an Internal Skill only through its Front Door, so it stays out of the menu; `disable-model-invocation` would block the Skill tool, and with it Delegation (ADR 0007).

### INT-002

An active Internal Skill is Delegated to by at least one skill of its own Skill Domain, which names it as `lucid:<name>`.

Nothing else may reach an Internal Skill (DL-001), so one that no skill of its Skill Domain names is dead and is retired (spec section 5.1).
<!-- /generated -->

## Examples

<!-- generated:examples INT -->
### INT-001 examples

- Passes: user-invocable: false.
- Passes: Front Doors are exempt.
- Fails: user-invocable not set.
- Fails: disable-model-invocation.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Only loaded when Delegated by lucid:fixture; not for direct use."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### INT-002 examples

- Passes: its Front Door Delegates to it.
- Fails: nothing names it.

Failing example, `skills/base-draft-part/SKILL.md`:

```text
---
name: "base-draft-part"
description: "Drafts a part. Only loaded when Delegated by lucid:base; not for direct use."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Do the job.
```
<!-- /generated -->
