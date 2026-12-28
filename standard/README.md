# The Skill Standard

Version: 0.9.0

The Skill Standard is the set of rules every [Skill](../GLOSSARY.md#plugin) in this [Plugin](../GLOSSARY.md#plugin) meets. The [Linter](../GLOSSARY.md#harness) checks each rule without a model. [Evals](../GLOSSARY.md#harness) and review check the rest.

## Scope

The Standard covers a skill's frontmatter, `metadata`, folder layout, body, size, name, vocabulary, language, Shared Files and cross-skill references. It also covers the Standard itself. The decisions behind it are in [docs/spec.md](../docs/spec.md) and the [ADRs](../docs/adr/). Skill Domains and their Layers are in [layers.yaml](../layers.yaml); capabilities and verbs are in [taxonomy.yaml](../taxonomy.yaml). Terms are in the [Glossary](../GLOSSARY.md).

## How to read a rule

- Each rule has an id, `<AREA>-<NNN>`, and an anchor in its area file, such as [FM-001](frontmatter.md#fm-001).
- **Severity**: an error fails `harness lint`. A warning is reported and does not fail it.
- **Profiles**: `claude-code` checks the source skills. `portable` checks the Portable Export.
- A rule marked with a `migrating` relaxation is a warning, not an error, for a skill with status `migrating`.
- Linter findings print the rule's link. Authoring Skills fetch a rule's text with the Harness MCP tool `standard_rule`.

Each area file has four sections: **Intent**, **Rules**, **Rationale** and **Examples**. The Harness generates the last three from the rule registry in `harness/src/lint/rules/`, so they always match the Linter. To change a rule, edit the registry and its fixtures, then run `bun run harness standard build`. The `STD-001` rule fails the build when a generated block differs from the registry.

## Areas

<!-- generated:index -->
| Area | Prefix | Rules |
|---|---|---|
| [Frontmatter](frontmatter.md) | `FM` | FM-001, FM-002, FM-003, FM-004, FM-005, FM-006, FM-007, FM-008, FM-009, FM-010, FM-011 |
| [Metadata](metadata.md) | `META` | META-001, META-002, META-003, META-005, META-006 |
| [Folder layout](layout.md) | `LAY` | LAY-001, LAY-002 |
| [Body](body.md) | `BODY` | BODY-001, BODY-002, BODY-003, BODY-004 |
| [Size](size.md) | `SIZE` | SIZE-001, SIZE-002, SIZE-003, SIZE-004, SIZE-005, SIZE-006 |
| [Naming](naming.md) | `NAME` | NAME-001, NAME-002, NAME-003, NAME-004 |
| [Layer Registry](layers.md) | `REG` | REG-001, REG-002, REG-003 |
| [Taxonomy](taxonomy.md) | `TAX` | TAX-001 |
| [Front Doors](front-doors.md) | `FD` | FD-001, FD-002, FD-003, FD-004, FD-005 |
| [Internal Skills](internal-skills.md) | `INT` | INT-001, INT-002, INT-003 |
| [Domain Layering](layering.md) | `DL` | DL-001, DL-002, DL-003, DL-004 |
| [Glossary](glossary.md) | `GLOS` | GLOS-001, GLOS-002 |
| [Language and style](language.md) | `LANG` | LANG-001, LANG-002, LANG-003, LANG-004, LANG-005, LANG-006, LANG-007 |
| [Shared Files](shared-files.md) | `SHARE` | SHARE-001, SHARE-002, SHARE-003 |
| [Cross-skill references](requires.md) | `REQ` | REQ-001, REQ-002, REQ-003 |
| [Running scripts](running.md) | `RUN` | RUN-001, RUN-002 |
| [The Standard itself](standard.md) | `STD` | STD-001, STD-002 |
| [Privacy](privacy.md) | `PRIV` | PRIV-001, PRIV-002 |
| [Evals](evals.md) | `EVAL` | EVAL-001, EVAL-002, EVAL-003, EVAL-004, EVAL-005 |
| [Collisions](collisions.md) | `COLL` | COLL-001, COLL-002 |
| [Releases](releases.md) | `REL` | REL-001 |
| [Portable Export](portable.md) | `PORT` | PORT-001 |
<!-- /generated -->

## Versions

The Standard has its own SemVer, in the `Version` line above:

- **MAJOR**: a new error rule, or a tightened rule.
- **MINOR**: a new warning rule, or a relaxed rule.
- **PATCH**: wording and examples.

Below 1.0.0, a MAJOR-class change bumps MINOR, as it does for the plugin and its skills.

A new error rule ships as a warning for one Release, with `promotesIn` set in the registry. The next Release PR makes it an error. `harness lint` prints the Standard version it ran.
