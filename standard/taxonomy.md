# Taxonomy

## Intent

The [Taxonomy](../GLOSSARY.md#skill-domains) is the single source of capabilities and verbs. This rule keeps [taxonomy.yaml](../taxonomy.yaml) valid against the [Layer Registry](layers.md).

## Rules

<!-- generated:rules TAX -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [TAX-001](#tax-001) | error | claude-code | `taxonomy.yaml` validates: `capabilities` maps Skill Domains of `layers.yaml` to capabilities named `<door>-<verb>-<object>`, where `<door>` is that Skill Domain's id or a door it lists, each with a one-line deliverable and a status; `verbs` is a closed verb list with a meaning and banned synonyms. |
<!-- /generated -->

## Rationale

<!-- generated:rationale TAX -->
### TAX-001

`taxonomy.yaml` validates: `capabilities` maps Skill Domains of `layers.yaml` to capabilities named `<door>-<verb>-<object>`, where `<door>` is that Skill Domain's id or a door it lists, each with a one-line deliverable and a status; `verbs` is a closed verb list with a meaning and banned synonyms.

The Taxonomy is the single source of capabilities and verbs; every naming rule reads it, so it must be well formed (spec section 5.3).
<!-- /generated -->

## Examples

<!-- generated:examples TAX -->
### TAX-001 examples

- Passes: a valid Taxonomy.
- Passes: a capability of an extra Front Door.
- Passes: a retired capability of a door that is gone.
- Fails: missing.
- Fails: does not parse.
- Fails: capability verb not on the list.
- Fails: capability prefix is another Skill Domain.
- Fails: capabilities of a Skill Domain not in layers.yaml.
- Fails: banned synonym is also a verb.
- Fails: retired capability without successor.

Failing example, `GLOSSARY.md`:

```text
**widget**:
The Skill Domain of parts.

**gadget**:
The old Skill Domain.
```
<!-- /generated -->
