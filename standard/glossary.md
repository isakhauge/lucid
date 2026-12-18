# Glossary

## Intent

One term has one meaning in the whole repo. These rules read the [Glossary](../GLOSSARY.md) directly: an `_Avoid_` alias fails in any tracked file, and a Leading Word that two skills share has to be a term.

## Rules

<!-- generated:rules GLOS -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [GLOS-001](#glos-001) | error | claude-code | No file in the repo, other than a third-party license file, uses an `_Avoid_` alias from GLOSSARY.md. |
| [GLOS-002](#glos-002) | error | claude-code | A Leading Word (an italic phrase in a skill's markdown) that two or more skills use is a Glossary term. |
<!-- /generated -->

## Rationale

<!-- generated:rationale GLOS -->
### GLOS-001

No file in the repo, other than a third-party license file, uses an `_Avoid_` alias from GLOSSARY.md.

An `_Avoid_` alias is wrong everywhere: one name for one meaning keeps skills, docs and the Harness in step. The Linter reads GLOSSARY.md directly, so the Glossary stays the single source (spec section 6).

### GLOS-002

A Leading Word (an italic phrase in a skill's markdown) that two or more skills use is a Glossary term.

A Leading Word anchors a behavior in few tokens. Once two skills lean on it, its meaning is shared and must have one definition (spec section 6).
<!-- /generated -->

## Examples

<!-- generated:examples GLOS -->
### GLOS-001 examples

- Passes: uses the term.
- Passes: the Glossary's own `_Avoid_:` line.
- Passes: alias inside a longer word.
- Passes: alias in a third-party license file.
- Passes: alias inside a snake_case identifier.
- Fails: alias in a doc.
- Fails: alias in a skill, other case and plural.
- Fails: alias with spaces for hyphens.
- Fails: alias in the Glossary outside an `_Avoid_:` line.

Failing example, `docs/a.md`:

```text
Each gizmo does one job.
```

### GLOS-002 examples

- Passes: a shared Leading Word that is a Glossary term.
- Passes: a Leading Word in one skill only.
- Passes: italics in code do not count.
- Fails: a Leading Word two skills share, not in the Glossary.
- Fails: shared through a reference file.

Failing example, `skills/b-skill/SKILL.md`:

```text
---
name: "b-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Clear the *fog-of-war*.
```
<!-- /generated -->
