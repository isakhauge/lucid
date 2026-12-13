# Portable Export

## Intent

`harness export` folds each Domain into one skill for surfaces other than Claude Code: the Front Door becomes `SKILL.md`, and the Domain's other skills become its references. Those surfaces do not expand Claude Code variables, do not resolve the plugin's namespace and load one folder only. These rules check the export, not the source, and run in the `portable` Profile. The export itself is in [docs/spec.md](../docs/spec.md) section 5.7.

## Rules

<!-- generated:rules PORT -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [PORT-001](#port-001) | error | portable | A Portable Export holds no Claude Code variable (`${CLAUDE_SKILL_DIR}`, `$ARGUMENTS`, …), no namespaced skill reference (`isakhauge-skills:<name>`), and no link out of its own folder. |
<!-- /generated -->

## Rationale

<!-- generated:rationale PORT -->
### PORT-001

A Portable Export holds no Claude Code variable (`${CLAUDE_SKILL_DIR}`, `$ARGUMENTS`, …), no namespaced skill reference (`isakhauge-skills:<name>`), and no link out of its own folder.

Other surfaces neither expand Claude Code variables nor resolve plugin namespaces, and they load one folder only (spec section 5.7). `harness export` rewrites all three, so a hit means the export missed one.
<!-- /generated -->

## Examples

<!-- generated:examples PORT -->
### PORT-001 examples

- Passes: plain text and a local link.
- Fails: a Claude Code variable.
- Fails: a namespaced reference.
- Fails: a link out of the folder.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Run `bun ${CLAUDE_SKILL_DIR}/scripts/x.ts`. Done when it exits 0.
```
<!-- /generated -->
