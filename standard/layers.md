# Layer Registry

## Intent

The [Layer Registry](../GLOSSARY.md#plugin), [layers.yaml](../layers.yaml), is the single source of Skill Domains: each one's id, Layer, concern, status and export flag. These rules keep it valid and make every skill name a Skill Domain that exists. See [ADR 0008](../docs/adr/0008-domain-layering.md).

## Rules

<!-- generated:rules REG -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [REG-001](#reg-001) | error | claude-code | `layers.yaml` validates: a list of Skill Domains, each with an `id` (one lowercase word of at most 12 letters), a `layer` (an integer, 0 or higher), a one-sentence `concern`, a `status` and an optional `export`; every id is a Glossary term. |
| [REG-002](#reg-002) | error | claude-code | No two entries in `layers.yaml` share an `id`. |
| [REG-003](#reg-003) | error | claude-code | The Skill Domain a name starts with has an entry in `layers.yaml`, and that entry is not retired. |
<!-- /generated -->

## Rationale

<!-- generated:rationale REG -->
### REG-001

`layers.yaml` validates: a list of Skill Domains, each with an `id` (one lowercase word of at most 12 letters), a `layer` (an integer, 0 or higher), a one-sentence `concern`, a `status` and an optional `export`; every id is a Glossary term.

The Layer Registry is the single source of Skill Domains and their Layers; the naming and Domain Layering rules read it, so it must be well formed (spec section 5.3, ADR 0008).

### REG-002

No two entries in `layers.yaml` share an `id`.

Each Skill Domain has exactly one Layer and one concern; a second entry would give it two (spec section 5.3).

### REG-003

The Skill Domain a name starts with has an entry in `layers.yaml`, and that entry is not retired.

Every skill belongs to exactly one Skill Domain, the one its name starts with, and the Layer Registry lists them all (spec section 5.1).
<!-- /generated -->

## Examples

<!-- generated:examples REG -->
### REG-001 examples

- Passes: a valid Layer Registry.
- Fails: missing.
- Fails: does not parse.
- Fails: negative layer.
- Fails: no concern.
- Fails: id of two words.
- Fails: Skill Domain id not a Glossary term.

Failing example, `GLOSSARY.md`:

```text
**widget**:
The Skill Domain of parts.

**gadget**:
The old Skill Domain.
```

### REG-002 examples

- Passes: unique ids.
- Fails: an id listed twice.

Failing example, `GLOSSARY.md`:

```text
**widget**:
The Skill Domain of parts.

**gadget**:
The old Skill Domain.
```

### REG-003 examples

- Passes: a known Skill Domain.
- Fails: an unknown Skill Domain.
- Fails: a retired Skill Domain.

Failing example, `skills/sprocket-check-part/SKILL.md`:

```text
---
name: "sprocket-check-part"
description: "Checks a part. Use when testing a rule."
disable-model-invocation: true
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
