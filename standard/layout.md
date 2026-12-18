# Folder layout

## Intent

A skill folder has a closed layout: `SKILL.md`, `references/`, `scripts/`, `assets/` and `evals/`. These rules keep every part where the Harness and the agent expect it, and keep stray files out of the plugin.

## Rules

<!-- generated:rules LAY -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [LAY-001](#lay-001) | error | claude-code | A skill folder holds only `SKILL.md`, `references/`, `scripts/`, `assets/` and `evals/` (with `trigger/`, `quality/` and `baseline.json`). |
| [LAY-002](#lay-002) | error | claude-code | Scripts are Bun TypeScript: every file in `scripts/` ends in `.ts`, or `.tsx` for JSX. |
<!-- /generated -->

## Rationale

<!-- generated:rationale LAY -->
### LAY-001

A skill folder holds only `SKILL.md`, `references/`, `scripts/`, `assets/` and `evals/` (with `trigger/`, `quality/` and `baseline.json`).

A closed layout lets the Harness find every part of every skill, and keeps stray files out of the plugin (spec section 3.6).

### LAY-002

Scripts are Bun TypeScript: every file in `scripts/` ends in `.ts`, or `.tsx` for JSX.

One script language keeps the Harness able to run and check every script (spec section 3.8).
<!-- /generated -->

## Examples

<!-- generated:examples LAY -->
### LAY-001 examples

- Passes: every allowed part.
- Fails: stray top-level file.
- Fails: unknown folder.
- Fails: unknown evals entry.

Failing example, `README.md`:

```text
# x
```

### LAY-002 examples

- Passes: TypeScript script.
- Passes: TSX script.
- Fails: Python script.

Failing example, `scripts/run.py`:

```text
print(1)
```
<!-- /generated -->
