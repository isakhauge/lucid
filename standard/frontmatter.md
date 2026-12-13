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
| [FM-006](#fm-006) | error | claude-code | A Model-invoked Skill's description is a what-clause, then `Use when …` within the first 300 characters. |
| [FM-007](#fm-007) | warning | claude-code | A description is written in the third person, verb first, with no `I` or `you`. |
| [FM-008](#fm-008) | warning | claude-code | A User-invoked Skill's description is one line. |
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

A Model-invoked Skill's description is a what-clause, then `Use when …` within the first 300 characters.

The agent picks Model-invoked Skills from their descriptions alone; the what-clause and first trigger must sit early, where truncated listings still show them (spec section 3.5).

### FM-007

A description is written in the third person, verb first, with no `I` or `you`.

Descriptions are injected into the agent's context; first and second person confuse who acts (spec section 3.5).

### FM-008

A User-invoked Skill's description is one line.

Only people read it, in the slash-command menu (spec section 3.5).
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
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Write the fixture. Done when the file exists.
```

### FM-006 examples

- Passes: what-clause, then Use when.
- Passes: User-invoked skills are exempt.
- Fails: no Use when.
- Fails: Use when too late.
- Fails: starts with the trigger.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture for tests."
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Write the fixture. Done when the file exists.
```

### FM-007 examples

- Passes: third person, verb first.
- Fails: second person.
- Fails: first person.
- Fails: not verb first.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "You can draft a fixture with this. Use when testing."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
