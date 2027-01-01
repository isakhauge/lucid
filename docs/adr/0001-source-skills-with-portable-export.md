# Source skills use Claude Code keys; portability comes from a generated export

Superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md).

Partly superseded by [ADR 0007](0007-front-doors-delegate-to-internal-skills.md).

Partly superseded on 2026-12-23 ([#212](https://github.com/isakhauge/lucid/issues/212)): portability is no longer a goal, and Releases no longer attach the Portable Exports. Skill Domains now Delegate to each other, and an export names each skill outside its own Skill Domain as one it does not include, so 8 of the 12 exports hold steps that cannot be carried out. `harness export` and its check in CI stay, so that this can be undone. Before exports are published again, they need one bundle with links between the Skill Domains, and a rule that fails on a missing dependency. The two Profiles still hold.

Only six frontmatter keys (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`) survive upload to claude.ai and the Skills API, but User-invoked Skills, forked execution and slash arguments need Claude Code-only keys. Source skills are therefore written against the `claude-code` Profile (an allowlist; `when_to_use`, `hooks` and `shell` stay banned), and the Harness generates a Portable Export that strips the Claude Code keys and rewrites Claude Code path variables; CI checks the source against `claude-code` and the export against `portable`.

## Considered Options

- **Portable only**: every source skill uses the six keys. Rejected: no User-invoked Skills, which are the default in this Plugin.
- **Claude Code only, portability best-effort**: rejected: breaks the map's rule that every skill is a valid Agent Skill.

## Consequences

- The Portable Export of a User-invoked Skill becomes model-invoked on other surfaces, and forked execution (`context: fork`) runs inline there.
- A skill with Bun scripts is marked non-portable until a sandbox runtime with Bun is verified.
