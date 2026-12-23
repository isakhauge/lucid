# Size

## Intent

Context is the scarcest resource a skill spends. These rules cap the body, the reference files, the Front Door and the skill listing that all skills share, using the calibrated local token estimate in `harness/config.json`.

## Rules

<!-- generated:rules SIZE -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [SIZE-001](#size-001) | warning | claude-code | The SKILL.md body is at most 2,000 tokens; above that, move detail into references/. |
| [SIZE-002](#size-002) | error | claude-code | The SKILL.md body is at most 5,000 tokens. |
| [SIZE-003](#size-003) | error | claude-code | A reference file over 100 lines opens with a table of contents. |
| [SIZE-004](#size-004) | warning | claude-code | A reference file is at most 10,000 tokens. |
| [SIZE-005](#size-005) | error | claude-code | All skills together take at most 8,000 characters in the skill listing, each as `- lucid:<name>: <description>` and a line break. |
| [SIZE-006](#size-006) | error | claude-code | A Front Door's body is under 1,000 tokens. |
<!-- /generated -->

## Rationale

<!-- generated:rationale SIZE -->
### SIZE-001

The SKILL.md body is at most 2,000 tokens; above that, move detail into references/.

The body loads on every invocation; detail that only some runs need belongs in a reference the skill reads on demand (spec section 4).

### SIZE-002

The SKILL.md body is at most 5,000 tokens.

A body this large crowds the context on every run; disclose detail into references, or split the skill (spec section 4).

A warning, not an error, for a skill with status `migrating`.

### SIZE-003

A reference file over 100 lines opens with a table of contents.

The agent often previews a long reference partially; a table of contents up top shows what the file holds (spec section 4).

A warning, not an error, for a skill with status `migrating`.

### SIZE-004

A reference file is at most 10,000 tokens.

A reference that large costs as much as several bodies when read; split it by concept (spec section 4).

### SIZE-005

All skills together take at most 8,000 characters in the skill listing, each as `- lucid:<name>: <description>` and a line break.

Claude Code lists every skill in every session, Internal Skills included, and gives the listing 1% of the context window. Lucid supports windows from 200,000 tokens, which gives 8,000 characters; past that, descriptions are dropped. The user's other skills share this room, so leave as much of it as you can: shorten a description, or merge or retire a skill, and do not raise the limit (spec section 4, ADR 0007).

### SIZE-006

A Front Door's body is under 1,000 tokens.

A Front Door only routes: it names the Skill Domain's skills and when to use each, and holds no procedure (spec sections 4 and 5.1).

A warning, not an error, for a skill with status `migrating`.
<!-- /generated -->

## Examples

<!-- generated:examples SIZE -->
### SIZE-001 examples

- Passes: exactly 2000 tokens.
- Fails: 2001 tokens.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…
```

### SIZE-002 examples

- Passes: exactly 5000 tokens.
- Fails: 5001 tokens.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…
```

### SIZE-003 examples

- Passes: 100 lines, no table of contents.
- Passes: long, with a Contents heading.
- Passes: long, with anchor links.
- Fails: 101 lines, no table of contents.

Failing example, `references/guide.md`:

```text
Line 1.
Line 2.
Line 3.
Line 4.
Line 5.
Line 6.
Line 7.
Line 8.
Line 9.
Line 10.
Line 11.
Line 12.
… 89 more lines
```

### SIZE-004 examples

- Passes: exactly 10000 tokens.
- Fails: 10001 tokens.

Failing example, `references/guide.md`:

```text
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…
```

### SIZE-005 examples

- Passes: exactly 8000 characters.
- Fails: 8001 characters.

Failing example, `skills/b-skill/SKILL.md`:

```text
---
name: "b-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example. xxxxxxxxxxxxxxx…
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Write the fixture. Done when the file exists.
```

### SIZE-006 examples

- Passes: 999 tokens.
- Passes: not a Front Door.
- Fails: 1000 tokens.

Failing example, `SKILL.md`:

```text
---
name: "authoring"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…
```
<!-- /generated -->
