# Invocations link to the span that delegated them, and only Internal Skills are judged on their work

Superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md).

The Store counts an Invocation as a flat span that ends at the next anchor ([ADR 0004](0004-content-free-store-fed-by-transcript-import.md)). That was written before Front Doors Delegated to Internal Skills ([ADR 0007](0007-front-doors-delegate-to-internal-skills.md)) and before Skills handed work to subagents ([ADR 0014](0014-skills-name-where-work-goes-to-a-subagent.md)). Now nearly every Front Door span closes as soon as it Delegates, so it holds almost nothing. Its tiny spans pull the Plugin medians down, and Internal Skills get flagged as duration and token outliers. Every Front Door also turns up with its own Internal Skills in almost every session, so `merge-candidates` would flag each pair. So spans stay flat, and each one records `parent_invocation_id`: the span that was open in the same turn when it anchored. For the first span of a subagent transcript, the parent is the span that was open in the main transcript when the Agent tool was called, matched by agent id. `weak-skills` computes its medians and flags over Internal Skills only. A Front Door is judged only on Routing Misses. A Routing Miss is a Front Door span that is followed, in the same session and within 2 user turns, by an anchor of a different Front Door, with no child span in between. `merge-candidates` skips every pair joined by `parent_invocation_id`, and the missed-trigger audit ranks Front Doors only.

## Considered Options

- **Nested spans, where the parent resumes when its child ends**: rejected. A transcript never marks where a skill ends, so the end would have to be guessed by a heuristic, and the parser would need a rewrite.
- **Roll Internal Skill metrics up into their Front Door, and judge only Front Doors**: rejected. A Finding would no longer name the `SKILL.md` to fix.
- **Count every Front Door span with no child span as a Routing Miss**: rejected. That also counts correct declines and clarifying questions.
- **Leave subagent spans unlinked**: rejected. Routing and merge queries would treat work sent to a subagent as unrelated to the skill that sent it.

## Consequences

- Work a caller does after its delegate returns is still credited to the delegate's span. A Front Door's compose step, and the rest of an Internal Skill after it Delegates to `lucid:workspace`, get counted as the delegate's work.
- `skill_invocations` gains a column, which is a Store migration (`PRAGMA user_version`). Rows imported before the migration have no parent until they are re-imported, and once Claude Code deletes a transcript, its rows can never get one.
- The importer has to join each main transcript to its subagent transcripts by agent id, and it needs a test fixture with a subagent.
- `weak-skills` needs to know which skills are Front Doors. The Internal Skill description form ("Internal to lucid:<sd>.") or the Store's `skill_registry` table can tell it.
- The Glossary entry for Invocation names its parent, and Routing Miss is a new Glossary term.
- Since a Front Door that does not fit hands the request on in the same turn, a child span is no longer always a Delegation. A child that is a different Front Door counts as a Routing Miss unless the Front Door, or a caller above it in the turn, declares it in `metadata.requires`. `skill_registry` stores that field for the Plugin's own skills.
- `harness store repair` re-imports the rows from before the migration whose transcripts still exist. For the rest, `merge-candidates` also skips a Front Door with its own Internal Skill when there is no link.
- A link can also be missing where a Delegation is by design, so `merge-candidates` skips a pair of which one skill declares the other in `metadata.requires`. It skips two Front Doors as well: they follow each other in a session because their work does, and no skill merges them.
- `ask` is not judged on Routing Misses. Its work is to name the Front Doors that fit, so the one that follows it is its result.
