# The Store is content-free and fed by transcript import

Superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md).

The Store records every skill Invocation from every plugin, but the transcripts it reads hold employer work data, so it keeps no prompt, file or tool-argument text: paths and branches are hashed, prompts survive only as Fingerprints, and mining reads live transcripts in memory while Claude Code still keeps them. Capture is one idempotent transcript importer (checkpoint: last record uuid plus content hash), triggered by a user-level SessionEnd hook and runnable by hand, instead of hooks that write on every tool call. Only per-skill aggregates for this Plugin's own skills, at day granularity, and Eval results may leave the Store for the public repo.

## Considered Options

- **Hook-time capture with session-end reconciliation**: rejected: hooks on the critical path of every tool call, and two code paths that must agree, for signals the transcript already holds.
- **Raw prompt text with short retention**: rejected: richer mining is not worth employer data at rest in a second place.

## Consequences

- Text that is not stored cannot be recovered later: once Claude Code deletes a transcript (default 30 days), any new analysis of that period sees only Fingerprints and counts.
- Other plugins' skill names stay in the Store and never reach the public repo, because they can reveal the employer.
