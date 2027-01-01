# The Domain is the export unit; shared content is vendored

Superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md).

Partly superseded by [ADR 0007](0007-front-doors-delegate-to-internal-skills.md).

Partly superseded on 2026-12-23 ([#212](https://github.com/isakhauge/lucid/issues/212)): Releases no longer ship one Portable Export per Skill Domain, because a Skill Domain that Delegates to another cannot do all its work alone. The reasons and what stays are in [ADR 0001](0001-source-skills-with-portable-export.md). The Skill Domain stays the unit that `harness export` writes, and Shared Files stay vendored.

Skills are atomic and User-invoked by default, but other surfaces cannot load one skill from another, and a reference outside a skill's own folder breaks portability. So each Domain has a User-invoked Front Door (a router, no procedure), and the Portable Export ships a whole Domain as one skill: the Front Door becomes `SKILL.md` and the Domain's other skills become its references. Content that several skills need is written once as a Shared File in `/shared` and vendored by the Harness into each consumer as a committed copy with a generated-from header; the Linter fails on drift. This refines [ADR 0001](0001-source-skills-with-portable-export.md), which exported skill by skill.

## Considered Options

- **Export each skill alone**: rejected: Front Door routing breaks outside Claude Code.
- **Shared content as Model-invoked reference skills**: rejected: every one adds a standing description to context, User-invoked Skills cannot load them, and they break in the export.
- **Shared files referenced in place (`../../shared/x.md`)**: rejected: breaks the closed folder layout and the export.

## Consequences

- The repository holds generated copies; editing a copy instead of its source in `/shared` is a Linter error.
- A Front Door's `description` follows the full model-facing grammar although Claude Code hides it, because the exported Domain skill is selected by it.
