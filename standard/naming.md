# Naming

## Intent

A name says which Skill Domain a skill belongs to and which one action it performs. These rules hold every name to the `<sd>-<verb>-<object>` grammar and to the closed verb list in [taxonomy.yaml](../taxonomy.yaml).

## Rules

<!-- generated:rules NAME -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [NAME-001](#name-001) | error | claude-code | A Front Door's name is its Skill Domain's id; every other name is `<sd>-<verb>-<object>`. |
| [NAME-002](#name-002) | error | claude-code | The verb in a name is on the closed verb list in `taxonomy.yaml`. |
| [NAME-003](#name-003) | error | claude-code | The verb in a name is not a banned synonym from `taxonomy.yaml`. |
| [NAME-004](#name-004) | error | claude-code | The verb in a name equals the description's main verb, its first word, after a leading `Deprecated: …` sentence. |
<!-- /generated -->

## Rationale

<!-- generated:rationale NAME -->
### NAME-001

A Front Door's name is its Skill Domain's id; every other name is `<sd>-<verb>-<object>`.

One grammar makes a skill's Skill Domain, and so its Layer, readable from its name alone, which is what makes Domain Layering checkable; it also keeps the flat skills/ folder sorted by Skill Domain (spec section 5.2).

### NAME-002

The verb in a name is on the closed verb list in `taxonomy.yaml`.

A closed verb list keeps names predictable and stops two verbs from meaning one action (spec section 5.5).

### NAME-003

The verb in a name is not a banned synonym from `taxonomy.yaml`.

Each action has one verb; its synonyms are banned in names only, so prose may still use them (spec section 5.3).

### NAME-004

The verb in a name equals the description's main verb, its first word, after a leading `Deprecated: …` sentence.

The name and the description name the same action, so a reader and the model see one deliverable (spec section 5.2).
<!-- /generated -->

## Examples

<!-- generated:examples NAME -->
### NAME-001 examples

- Passes: sd-verb-object.
- Passes: object of two words.
- Passes: Front Door.
- Fails: no object.

Failing example, `skills/widget-check/SKILL.md`:

```text
---
name: "widget-check"
description: "Checks a part. Use when testing a rule."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### NAME-002 examples

- Passes: listed verb.
- Fails: unlisted verb.

Failing example, `skills/widget-paint-part/SKILL.md`:

```text
---
name: "widget-paint-part"
description: "Paints a part. Use when testing a rule."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### NAME-003 examples

- Passes: banned word as the object.
- Fails: banned synonym as the verb.

Failing example, `skills/widget-lint-part/SKILL.md`:

```text
---
name: "widget-lint-part"
description: "Lints a part. Use when testing a rule."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### NAME-004 examples

- Passes: Checks for check.
- Passes: Diagnoses for diagnose.
- Passes: Front Door has no verb.
- Passes: a deprecated skill's redirect comes first.
- Fails: description leads with another verb.

Failing example, `skills/widget-check-part/SKILL.md`:

```text
---
name: "widget-check-part"
description: "Diagnoses a part. Use when testing."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
