# Taxonomy

## Intent

The [Taxonomy](../GLOSSARY.md#skill-domains) is the single source of Domains, capabilities and verbs. These rules keep [taxonomy.yaml](../taxonomy.yaml) valid and make every skill name a Domain that exists.

## Rules

<!-- generated:rules TAX -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [TAX-001](#tax-001) | error | claude-code | `taxonomy.yaml` validates: Domains with `id`, `purpose`, `status` and `export`; capabilities named `<domain>-<verb>-<object>` with a one-line deliverable and a status; a closed verb list with a meaning and banned synonyms; every Domain id a Glossary term. |
| [TAX-002](#tax-002) | error | claude-code | `metadata.domain` names a Domain in `taxonomy.yaml` that is not retired. |
<!-- /generated -->

## Rationale

<!-- generated:rationale TAX -->
### TAX-001

`taxonomy.yaml` validates: Domains with `id`, `purpose`, `status` and `export`; capabilities named `<domain>-<verb>-<object>` with a one-line deliverable and a status; a closed verb list with a meaning and banned synonyms; every Domain id a Glossary term.

The Taxonomy is the single source of Domains and verbs; every naming rule reads it, so it must be well formed (spec section 5.3).

### TAX-002

`metadata.domain` names a Domain in `taxonomy.yaml` that is not retired.

Every skill belongs to exactly one Domain, and the Taxonomy lists them all (spec sections 3.3 and 5.1).
<!-- /generated -->

## Examples

<!-- generated:examples TAX -->
### TAX-001 examples

- Passes: a valid Taxonomy.
- Fails: missing.
- Fails: does not parse.
- Fails: capability verb not on the list.
- Fails: capability prefix is another Domain.
- Fails: banned synonym is also a verb.
- Fails: retired capability without successor.
- Fails: Domain id not a Glossary term.

Failing example, `GLOSSARY.md`:

```text
**widget**:
The Domain of parts.

**gadget**:
The old Domain.
```

### TAX-002 examples

- Passes: a known Domain.
- Fails: an unknown Domain.
- Fails: a retired Domain.

Failing example, `skills/sprocket-check-part/SKILL.md`:

```text
---
name: "sprocket-check-part"
description: "Checks a part. Use when testing a rule."
disable-model-invocation: true
metadata: {"domain":"sprocket","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","…
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
