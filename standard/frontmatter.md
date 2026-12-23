# Frontmatter

## Intent

Frontmatter is the part of a skill that every agent surface reads first: the name and description decide whether the skill loads at all. These rules keep it parseable, within the open Agent Skills standard, and shaped so that the agent picks the right skill from its description alone. See [ADR 0001](../docs/adr/0001-source-skills-with-portable-export.md) for the two Profiles.

## Rules

<!-- generated:rules FM -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [FM-001](#fm-001) | error | claude-code, portable | Every skill folder has a SKILL.md that opens with YAML frontmatter that parses to a mapping. |
| [FM-002](#fm-002) | error | claude-code | Frontmatter uses only the `claude-code` Profile's allowlisted keys; `when_to_use`, `hooks` and `shell` are banned. |
| [FM-003](#fm-003) | error | portable | Portable Export frontmatter uses only the six open-standard keys. |
| [FM-004](#fm-004) | error | claude-code, portable | `name` is 1-64 characters of lowercase kebab-case, without `claude` or `anthropic`, and equals the folder name. |
| [FM-005](#fm-005) | error | claude-code, portable | Open-standard fields have their standard types: `description` 1-1,024 characters, `compatibility` at most 500, `allowed-tools` a string, `metadata` a map of strings. |
| [FM-006](#fm-006) | error | claude-code | A Front Door's description opens with its Identity Hook and a definition of intent, then one `Use when …` clause starting within the first 300 characters that names every branch of its Skill Domain; a `Not for …, see lucid:<sibling>.` sentence may follow. |
| [FM-007](#fm-007) | warning | claude-code | A description is written in the third person, with no `I` or `you`, no angle brackets and no markdown. |
| [FM-008](#fm-008) | warning | claude-code | A description is one line. |
| [FM-009](#fm-009) | error | claude-code | An Internal Skill's description is a verb-first what-clause, then `Internal to lucid:<door>.`, where `<door>` is the Front Door its name starts with; it has no `Use when …` clause. |
| [FM-010](#fm-010) | warning | claude-code | A Front Door's description is at most 300 characters. |
| [FM-011](#fm-011) | warning | claude-code | A Front Door's description does not open with a `taxonomy.yaml` verb. |
<!-- /generated -->

## Rationale

<!-- generated:rationale FM -->
### FM-001

Every skill folder has a SKILL.md that opens with YAML frontmatter that parses to a mapping.

The Agent Skills standard identifies a skill by SKILL.md and reads its name and description from the frontmatter; every other rule depends on it.

### FM-002

Frontmatter uses only the `claude-code` Profile's allowlisted keys; `when_to_use`, `hooks` and `shell` are banned.

A closed key set keeps source skills reviewable and exportable (ADR 0001, spec section 3.2).

### FM-003

Portable Export frontmatter uses only the six open-standard keys.

Only `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` survive outside Claude Code (spec section 3.1).

### FM-004

`name` is 1-64 characters of lowercase kebab-case, without `claude` or `anthropic`, and equals the folder name.

The strictest intersection of the three Anthropic sources, so a name is valid on every surface (spec section 3.4).

### FM-005

Open-standard fields have their standard types: `description` 1-1,024 characters, `compatibility` at most 500, `allowed-tools` a string, `metadata` a map of strings.

Values outside the Agent Skills specification fail on other surfaces (spec section 3.5, Agent Skills specification).

### FM-006

A Front Door's description opens with its Identity Hook and a definition of intent, then one `Use when …` clause starting within the first 300 characters that names every branch of its Skill Domain; a `Not for …, see lucid:<sibling>.` sentence may follow.

The agent picks a Front Door from its description alone. The hook frames what the Domain is, and the trigger must sit early, where truncated listings still show it (spec section 3.5, ADR 0016). The Linter checks the clause and its position; review checks that the hook is the Domain's and that every branch is named.

### FM-007

A description is written in the third person, with no `I` or `you`, no angle brackets and no markdown.

Descriptions are injected into the agent's context; first and second person confuse who acts, and angle brackets and markdown render as noise in the listing (spec section 3.5).

### FM-008

A description is one line.

The skill listing and the slash-command menu show one line; a line break splits what the agent and the user see (spec section 3.5).

### FM-009

An Internal Skill's description is a verb-first what-clause, then `Internal to lucid:<door>.`, where `<door>` is the Front Door its name starts with; it has no `Use when …` clause.

`user-invocable: false` hides a skill from the menu only, so the agent still reads its description and may load it unasked. Naming the one Front Door that Delegates to it, and offering no trigger, keeps it out of direct use (ADR 0007).

### FM-010

A Front Door's description is at most 300 characters.

About 240 characters per Front Door keeps the skill listing under SIZE-005 (spec sections 3.5 and 4); 300 is the warning line.

### FM-011

A Front Door's description does not open with a `taxonomy.yaml` verb.

A Front Door that opens with a verb has no hook (ADR 0016).
<!-- /generated -->

## Examples

<!-- generated:examples FM -->
### FM-001 examples

- Passes: frontmatter parses.
- Fails: no SKILL.md.
- Fails: no frontmatter.
- Fails: frontmatter is not YAML.
- Fails: frontmatter is a list.

Failing example, `README.md`:

```text
# Not a skill
```

### FM-002 examples

- Passes: allowlisted keys only.
- Fails: banned key when_to_use.
- Fails: unknown key.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
when_to_use: "When testing."
---
1. Write the fixture. Done when the file exists.
```

### FM-003 examples

- Passes: six keys only.
- Fails: Claude Code key in an export.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-004 examples

- Passes: kebab-case name equal to the folder.
- Fails: missing name.
- Fails: uppercase.
- Fails: reserved word.
- Fails: name differs from folder.
- Fails: too long.

Failing example, `SKILL.md`:

```text
---
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-005 examples

- Passes: standard types.
- Fails: missing description.
- Fails: description over 1,024 characters.
- Fails: allowed-tools as a list.
- Fails: metadata value not a string.
- Fails: compatibility over 500 characters.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-006 examples

- Passes: a hook, then Use when.
- Passes: Internal Skills are exempt.
- Fails: no Use when.
- Fails: Use when past 300.
- Fails: opens with Use when.

Failing example, `SKILL.md`:

```text
---
name: "fixture"
description: "Fixture workshop that turns a rule into examples."
metadata: {"task-type":"judgment","deliverable":"routing only","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-007 examples

- Passes: third person, plain text.
- Fails: second person.
- Fails: first person.
- Fails: angle brackets.
- Fails: markdown.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "You can draft a fixture with this. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-008 examples

- Passes: one line.
- Fails: two lines.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture.\nUse when testing."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-009 examples

- Passes: the Delegation sentence.
- Passes: Front Doors are exempt.
- Fails: no Delegation sentence.
- Fails: another Front Door.
- Fails: a Use when clause.
- Fails: no what-clause.
- Fails: not verb first.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-010 examples

- Passes: exactly 300 characters.
- Passes: Internal Skills are exempt.
- Fails: 301 characters.

Failing example, `SKILL.md`:

```text
---
name: "fixture"
description: "Fixture workshop. Use when testingxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…
metadata: {"task-type":"judgment","deliverable":"routing only","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### FM-011 examples

- Passes: opens with a hook.
- Passes: Internal Skills are exempt.
- Fails: opens with a listed verb.

Failing example, `skills/widget/SKILL.md`:

```text
---
name: "widget"
description: "Checks parts. Use when testing a rule."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
