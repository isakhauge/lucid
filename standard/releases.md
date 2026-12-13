# Releases

## Intent

A user installs the whole plugin, but each skill carries its own version. These rules keep the versions in one place agree with each other, so `plugin.json`, the marketplace entry, `CHANGELOG.md` and every `metadata.version` tell the same story. `harness release` writes all of them in one Release PR. The bump rules, blocks and retirement are in [docs/spec.md](../docs/spec.md) section 13.

## Rules

<!-- generated:rules REL -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [REL-001](#rel-001) | error | claude-code | Versions agree: `plugin.json`, the plugin's entry in `marketplace.json` and the latest Release in `CHANGELOG.md` carry one version, and each skill's `metadata.version` equals the version that Release gives it. |
<!-- /generated -->

## Rationale

<!-- generated:rationale REL -->
### REL-001

Versions agree: `plugin.json`, the plugin's entry in `marketplace.json` and the latest Release in `CHANGELOG.md` carry one version, and each skill's `metadata.version` equals the version that Release gives it.

`harness release` writes every version in one change; a hand edit to one of them would ship a plugin whose parts disagree on what they are (spec section 13.2).
<!-- /generated -->

## Examples

<!-- generated:examples REL -->
### REL-001 examples

- Passes: all agree.
- Passes: no CHANGELOG yet, no version in the marketplace.
- Fails: marketplace differs.
- Fails: CHANGELOG release differs.
- Fails: a skill differs from its Release line.

Failing example, `skills/fixture-skill/SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
