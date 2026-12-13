# Size

## Intent

Context is the scarcest resource a skill spends. These rules cap the body, the reference files, the Front Door and the shared budget for Model-invoked descriptions, using the calibrated local token estimate in `harness/config.json`.

## Rules

<!-- generated:rules SIZE -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [SIZE-001](#size-001) | warning | claude-code | The SKILL.md body is at most 2,000 tokens; above that, move detail into references/. |
| [SIZE-002](#size-002) | error | claude-code | The SKILL.md body is at most 5,000 tokens. |
| [SIZE-003](#size-003) | error | claude-code | A reference file over 100 lines opens with a table of contents. |
| [SIZE-004](#size-004) | warning | claude-code | A reference file is at most 10,000 tokens. |
| [SIZE-005](#size-005) | error | claude-code | The descriptions of all Model-invoked Skills together are at most 4,000 characters. |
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

The descriptions of all Model-invoked Skills together are at most 4,000 characters.

Every Model-invoked description sits in the agent's context in every session, and the skill listing is truncated past its budget; the Collection shares one budget (spec section 4).

### SIZE-006

A Front Door's body is under 1,000 tokens.

A Front Door only routes: it names the Domain's skills and when to use each, and holds no procedure (spec sections 4 and 5.1).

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
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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

- Passes: exactly 4000 characters.
- Passes: User-invoked descriptions do not count.
- Fails: 4001 characters.

Failing example, `skills/b-skill/SKILL.md`:

```text
---
name: "b-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example. xxxxxxxxxxxxxxx…
disable-model-invocation: false
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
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
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx…
```
<!-- /generated -->
