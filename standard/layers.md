# Layer Registry

## Intent

The [Layer Registry](../GLOSSARY.md#plugin), [layers.yaml](../layers.yaml), is the single source of Skill Domains: each one's id, Layer, concern, extra Front Doors, status and export flag. These rules keep it valid and make every skill name a Skill Domain that exists. See [ADR 0008](../docs/adr/0008-domain-layering.md).

## Rules

<!-- generated:rules REG -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [REG-001](#reg-001) | error | claude-code | `layers.yaml` validates: a list of Skill Domains, each with an `id` (one lowercase word of at most 12 letters), a `layer` (an integer, 0 or higher), a one-sentence `concern`, a `card`, a `status`, an optional `export` and an optional `doors`; every id is a Glossary term. `doors` lists the extra Front Doors, each with a `name`, a one-sentence `concern` and a `card`. A `card` is one line of at most 40 characters that tells a user what the Front Door gives them; an active Skill Domain and its doors need one. A door's name is one lowercase word of at most 12 letters, and it is no id, no other door and no verb of `taxonomy.yaml`. |
| [REG-002](#reg-002) | error | claude-code | No two entries in `layers.yaml` share an `id`. |
| [REG-003](#reg-003) | error | claude-code | The first word of a name is a Skill Domain in `layers.yaml`, or a door that one lists, and that Skill Domain is not retired. |
<!-- /generated -->

## Rationale

<!-- generated:rationale REG -->
### REG-001

`layers.yaml` validates: a list of Skill Domains, each with an `id` (one lowercase word of at most 12 letters), a `layer` (an integer, 0 or higher), a one-sentence `concern`, a `card`, a `status`, an optional `export` and an optional `doors`; every id is a Glossary term. `doors` lists the extra Front Doors, each with a `name`, a one-sentence `concern` and a `card`. A `card` is one line of at most 40 characters that tells a user what the Front Door gives them; an active Skill Domain and its doors need one. A door's name is one lowercase word of at most 12 letters, and it is no id, no other door and no verb of `taxonomy.yaml`.

The Layer Registry is the single source of Skill Domains and their Layers; the naming and Domain Layering rules read it, so it must be well formed (spec section 5.3, ADR 0008). The skill map shows the `card` of each Front Door, because a description is written for Claude.

### REG-002

No two entries in `layers.yaml` share an `id`.

Each Skill Domain has exactly one Layer and one concern; a second entry would give it two (spec section 5.3).

### REG-003

The first word of a name is a Skill Domain in `layers.yaml`, or a door that one lists, and that Skill Domain is not retired.

Every skill belongs to exactly one Skill Domain, which the first word of its name leads to, and the Layer Registry lists them all (spec section 5.1).
<!-- /generated -->

## Examples

<!-- generated:examples REG -->
### REG-001 examples

- Passes: a valid Layer Registry.
- Passes: an extra Front Door.
- Passes: a door named with a banned synonym.
- Fails: missing.
- Fails: does not parse.
- Fails: negative layer.
- Fails: no concern.
- Fails: an active Skill Domain without a card.
- Fails: a card that is too long for the map.
- Fails: a door without a card.
- Fails: id of two words.
- Fails: Skill Domain id not a Glossary term.
- Fails: a door of two words.
- Fails: a door without a concern.
- Fails: a door with the id of a Skill Domain.
- Fails: a door named with a verb.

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
- Passes: a listed door.
- Fails: an unknown Skill Domain.
- Fails: a retired Skill Domain.

Failing example, `skills/sprocket-check-part/SKILL.md`:

```text
---
name: "sprocket-check-part"
description: "Checks a part. Use when testing a rule."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
