# Domain Layering

## Intent

When skills Reference and Delegate to each other, a change in one can silently break another. Domain Layering applies the dependency rule: a skill names only skills of its own Skill Domain and the [Front Doors](front-doors.md) of lower [Layers](../GLOSSARY.md#plugin), always by Qualified Name, and Delegates only through the Skill tool. These rules check every `lucid:<name>` reference against the [Layer Registry](layers.md). See [ADR 0008](../docs/adr/0008-domain-layering.md).

## Rules

<!-- generated:rules DL -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [DL-001](#dl-001) | error | claude-code | A skill never References or Delegates to an Internal Skill of another Skill Domain; cross-Skill-Domain work enters through a Front Door of that Skill Domain. |
| [DL-002](#dl-002) | error | claude-code | A skill References or Delegates to another Skill Domain only when that Skill Domain's Layer is lower than its own. |
| [DL-003](#dl-003) | error | claude-code | A skill names another skill of the Plugin by its Qualified Name, `lucid:<name>`, never by the bare name. A shell command such as `git diff` is not a name. |
| [DL-004](#dl-004) | error | claude-code | Only skills of the `git` Skill Domain give a git command, or one of a git host's tool, in inline code or in a fenced code block; every other skill Delegates to `lucid:git`. |
<!-- /generated -->

## Rationale

<!-- generated:rationale DL -->
### DL-001

A skill never References or Delegates to an Internal Skill of another Skill Domain; cross-Skill-Domain work enters through a Front Door of that Skill Domain.

A Skill Domain's Front Doors are its public interface, so its Internal Skills can be split, merged or renamed without touching other Skill Domains (ADR 0008).

### DL-002

A skill References or Delegates to another Skill Domain only when that Skill Domain's Layer is lower than its own.

Dependencies point downward. With no same-Layer or upward link, the Layers are a topological order of the Delegation graph: no cycle can form, and each link is checked by comparing two numbers (ADR 0008).

### DL-003

A skill names another skill of the Plugin by its Qualified Name, `lucid:<name>`, never by the bare name. A shell command such as `git diff` is not a name.

A bare name such as `git` can collide with skills of other plugins or the user's own; the Qualified Name is unambiguous, and it is what the Linter checks (ADR 0008).

### DL-004

Only skills of the `git` Skill Domain give a git command, or one of a git host's tool, in inline code or in a fenced code block; every other skill Delegates to `lucid:git`.

Git work that is written down in one place follows one set of safety rules: no lost work, no forced push, no skipped hook. A copy in another Skill Domain would drift from them (ADR 0010).
<!-- /generated -->

## Examples

<!-- generated:examples DL -->
### DL-001 examples

- Passes: the other Skill Domain's Front Door.
- Passes: an extra Front Door, and an Internal Skill behind the other door of the same Skill Domain.
- Fails: another Skill Domain's Internal Skill.

Failing example, `skills/top/SKILL.md`:

```text
---
name: "top"
description: "Routes top work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active","re…
---
1. Delegate to `lucid:mid-check-part`.
```

### DL-002 examples

- Passes: a lower Layer.
- Fails: the same Layer.
- Fails: an extra Front Door on a higher Layer.
- Fails: a higher Layer.

Failing example, `skills/top/SKILL.md`:

```text
---
name: "top"
description: "Routes top work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Route.
```

### DL-003 examples

- Passes: Qualified Names.
- Passes: a shell command whose program shares a skill's name.
- Fails: a bare name in code.
- Fails: a bare slash command.
- Fails: a bare name that is also a program.

Failing example, `skills/top/SKILL.md`:

```text
---
name: "top"
description: "Routes top work. Use when testing a rule, or when writing an example."
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Delegate to `mid`.
```

### DL-004 examples

- Passes: a git command in the git Skill Domain.
- Passes: another skill that Delegates.
- Passes: a fenced code block with no git command.
- Fails: a git command in a fenced code block.
- Fails: a git command after another in a fenced line.
- Fails: a git command in another Skill Domain.
- Fails: a command of a host's tool.

Failing example, `skills/git-check-part/SKILL.md`:

```text
---
name: "git-check-part"
description: "Drafts a part. Internal to lucid:git."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Run `git diff`.
```
<!-- /generated -->
