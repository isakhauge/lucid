# Body

## Intent

The body is what the agent reads on every invocation. These rules keep it free of a restating title, keep its links loadable on any machine, keep a [Skill Brief](../GLOSSARY.md#plugin) visible until its body is written, and hold every body to one template of H2 sections, so that each is read the same way.

## Rules

<!-- generated:rules BODY -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [BODY-001](#body-001) | warning | claude-code | The body does not open with an H1 that restates the skill's name. |
| [BODY-002](#body-002) | error | claude-code | Local links are relative forward-slash paths to a file in the skill, at most one folder deep. |
| [BODY-003](#body-003) | warning | claude-code | A `scoped` skill is a Skill Brief: its body is not written yet. |
| [BODY-004](#body-004) | warning | claude-code | The body's H2 headings are drawn from `North star`, `Terms`, `Principles`, `Moves`, `Invariants`, `Definition of done`, `Failure modes` and `Boundaries`, in that order, and include `North star`, `Moves`, `Invariants` and `Definition of done`. |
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

### BODY-004

The body's H2 headings are drawn from `North star`, `Terms`, `Principles`, `Moves`, `Invariants`, `Definition of done`, `Failure modes` and `Boundaries`, in that order, and include `North star`, `Moves`, `Invariants` and `Definition of done`.

One template puts intent first and keeps hard constraints in one place, so every body is read the same way (spec section 3.7, ADR 0017). A `scoped` skill is exempt: its body is one line (BODY-003). It stays a warning while pre-template bodies exist.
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
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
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
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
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
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"scoped"}
---
A fixture.
```

### BODY-004 examples

- Passes: the four required sections.
- Passes: all eight sections.
- Passes: scoped skill is exempt.
- Fails: missing Moves.
- Fails: Invariants before Moves.
- Fails: ## Identity.
- Fails: ## Concepts, an unknown heading.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
## North star

Text.

## Invariants

… 5 more lines
```
<!-- /generated -->
