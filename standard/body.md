# Body

## Intent

The body is what the agent reads on every invocation. These rules keep it free of a restating title, keep its links loadable on any machine, and keep a [Skill Brief](../GLOSSARY.md#collection) visible until its body is written.

## Rules

<!-- generated:rules BODY -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [BODY-001](#body-001) | warning | claude-code | The body does not open with an H1 that restates the skill's name. |
| [BODY-002](#body-002) | error | claude-code | Local links are relative forward-slash paths to a file in the skill, at most one folder deep. |
| [BODY-003](#body-003) | warning | claude-code | A `scoped` skill is a Skill Brief: its body is not written yet. |
<!-- /generated -->

## Rationale

<!-- generated:rationale BODY -->
### BODY-001

The body does not open with an H1 that restates the skill's name.

The name is already in the frontmatter; a restating heading spends tokens and says nothing (spec section 3.7).

A warning, not an error, for a skill with status `migrating`.

### BODY-002

Local links are relative forward-slash paths to a file in the skill, at most one folder deep.

Skills load one level of references on demand; absolute, backslash or deep paths break on other machines and surfaces (spec section 3.7).

A warning, not an error, for a skill with status `migrating`.

### BODY-003

A `scoped` skill is a Skill Brief: its body is not written yet.

A Skill Brief may sit in the repo, but it must not ship; the warning keeps it visible until draft (spec section 12.3).
<!-- /generated -->

## Examples

<!-- generated:examples BODY -->
### BODY-001 examples

- Passes: opens with a step.
- Fails: H1 restates the name.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
# Fixture skill

1. Write it.
```

### BODY-002 examples

- Passes: link to a reference.
- Fails: absolute path.
- Fails: backslash path.
- Fails: parent path.
- Fails: two folders deep.
- Fails: missing target.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
Read [x](/etc/guide.md).
```

### BODY-003 examples

- Passes: active skill.
- Fails: scoped skill.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
A fixture.
```
<!-- /generated -->
