# Every skill carries its own SemVer, though only the plugin can be installed

Superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md).

Claude Code installs the whole plugin, so no user can pin one skill. Each skill still carries `metadata.version` (SemVer), bumped by its contract: MAJOR for a changed deliverable, name, invocation mode, required input or Output Register; MINOR for added capability; PATCH for wording and fixes. The per-skill version gives Baselines, Improvement Proposals and the changelog a contract history to attach to. The plugin has its own SemVer, bumped by the largest skill bump in a Release, and only the plugin is tagged.

## Considered Options

- **Plugin version only**: rejected: the changelog cannot say which skill broke its contract, and Baselines have no version to attach to.
- **Per-skill git tags as well**: rejected: a tag that cannot be installed on its own is noise.

## Consequences

- Every Release writes versions into several files (`SKILL.md`, `plugin.json`, `marketplace.json`, `CHANGELOG.md`), so a Linter rule must fail any mismatch.
- A split or merge must carry versions forward: each new skill starts at the highest parent version with a MAJOR bump.
