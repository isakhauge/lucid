# Front Doors

## Intent

A user sees only [Front Doors](../GLOSSARY.md#plugin). Each Skill Domain has a main one, named with its id, and may list extra ones in `doors` in [layers.yaml](../layers.yaml). A Front Door routes each request to Internal Skills of its own Skill Domain, or Delegates to Front Doors of lower Layers, and composes their results; it does no domain work itself. The main Front Door also Delegates to the extra ones. These rules keep every Skill Domain reachable and every Front Door both startable by a user and Delegable by the agent. See [ADR 0007](../docs/adr/0007-front-doors-delegate-to-internal-skills.md).

## Rules

<!-- generated:rules FD -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [FD-001](#fd-001) | error | claude-code | Every Skill Domain in `layers.yaml` that is not planned or retired has its main Front Door, a skill named with its id, and one Front Door for each name in its `doors`. |
| [FD-002](#fd-002) | error | claude-code | A Front Door sets none of `disable-model-invocation: true`, `user-invocable: false` or `context: fork`. |
| [FD-003](#fd-003) | error | claude-code | `ask-suggest-skills/references/front-doors.md` lists every active Front Door but ask's own, as `harness catalog` writes it, and the skill's `metadata.requires` names each of them. |
| [FD-004](#fd-004) | error | claude-code | In a Skill Domain with an extra Front Door, the main one has each active extra one in its `metadata.requires`, and no other skill of the Skill Domain names one of its Front Doors, except a deprecated Front Door that names its successor. |
| [FD-005](#fd-005) | error | claude-code | In a Skill Domain with an active extra Front Door, each active Front Door has at least 2 active Internal Skills whose names start with it. |
<!-- /generated -->

## Rationale

<!-- generated:rationale FD -->
### FD-001

Every Skill Domain in `layers.yaml` that is not planned or retired has its main Front Door, a skill named with its id, and one Front Door for each name in its `doors`.

Users see only Front Doors, and skills of higher Layers enter a Skill Domain only through them, so its Internal Skills can change behind them (spec section 5.1, ADR 0007). The main one has the id as its name, so each Skill Domain can be started by its id.

### FD-002

A Front Door sets none of `disable-model-invocation: true`, `user-invocable: false` or `context: fork`.

A user starts a Front Door, so it stays in the menu; skills of higher Layers Delegate to it, which `disable-model-invocation` would block; and it may ask the user to clarify, which a forked subagent cannot (ADR 0007).

### FD-003

`ask-suggest-skills/references/front-doors.md` lists every active Front Door but ask's own, as `harness catalog` writes it, and the skill's `metadata.requires` names each of them.

The skill listing drops rarely used descriptions when it runs over budget, so the ask Skill Domain reads its own generated copy; a hand edit or a stale copy would suggest Front Doors that no longer match (ADR 0008).

### FD-004

In a Skill Domain with an extra Front Door, the main one has each active extra one in its `metadata.requires`, and no other skill of the Skill Domain names one of its Front Doors, except a deprecated Front Door that names its successor.

A user who starts the main Front Door must reach everything the Skill Domain does. The other skills name the Internal Skill they need, which saves loading a Front Door and keeps cycles out of `metadata.requires` (REQ-002). A renamed Front Door leaves its old command behind for one Release, and all that it does is to lead to the new one (ADR 0029).

### FD-005

In a Skill Domain with an active extra Front Door, each active Front Door has at least 2 active Internal Skills whose names start with it.

A Front Door costs room in the skill listing and one more command to choose from; one with a single skill behind it does not earn that, and its skill fits behind another Front Door.
<!-- /generated -->

## Examples

<!-- generated:examples FD -->
### FD-001 examples

- Passes: each active Skill Domain has its Front Door.
- Passes: a Skill Domain with an extra Front Door.
- Fails: an active Skill Domain without one.
- Fails: a listed door without its skill.

Failing example, `skills/side/SKILL.md`:

```text
---
name: "side"
description: "Routes side work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Route.
```

### FD-002 examples

- Passes: none set.
- Fails: disable-model-invocation.
- Fails: user-invocable: false.
- Fails: context: fork.

Failing example, `SKILL.md`:

```text
---
name: "fixture"
description: "Routes fixture work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"routing only","version":"0.1.0","status":"active"}
disable-model-invocation: true
---
1. Write the fixture. Done when the file exists.
```

### FD-003 examples

- Passes: no catalog skill.
- Passes: an up-to-date catalog.
- Passes: an up-to-date catalog in a CRLF checkout.
- Fails: a stale catalog.

Failing example, `skills/ask-suggest-skills/references/front-doors.md`:

```text
 <!-- Generated by `harness catalog` from each Front Door's description. Do not edit. -->
# Front Doors

Every Front Door of the Plugin but this Skill Domain's own, with its description.

- `lucid:base`: Routes base work. Use when testing a rule, or when writing an example.
- `lucid:mid`: Routes mid work. Use when testing a rule, or when writing an example.
- `lucid:side`: Routes side work. Use when testing a rule, or when writing an example.
- `lucid:gone`: Routes top work. Use when testing a rule, or when writing an example.
```

### FD-004 examples

- Passes: the main Front Door Delegates to the extra one.
- Passes: an extra Front Door that is not active yet.
- Passes: a deprecated extra one that leads to its successor.
- Fails: the main Front Door leaves the extra one out.
- Fails: the extra Front Door names the main one.
- Fails: a deprecated extra one that names a Front Door which is not its successor.
- Fails: an Internal Skill names a Front Door of its Skill Domain.

Failing example, `skills/mid/SKILL.md`:

```text
---
name: "mid"
description: "Routes mid work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active","re…
---
1. Delegate to `lucid:mid-check-part` or `lucid:mid-check-bolt`.
```

### FD-005 examples

- Passes: two Internal Skills behind each.
- Passes: a Skill Domain with one Front Door may have one Internal Skill.
- Fails: one Internal Skill behind the extra Front Door.
- Fails: one Internal Skill behind the main Front Door.

Failing example, `skills/annex/SKILL.md`:

```text
---
name: "annex"
description: "Routes annex work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active","re…
---
1. Delegate to `lucid:annex-check-part`.
```
<!-- /generated -->
