# Claude Code skill-listing budget for longer Front Door descriptions

Resolves #127 (map #125). Builds on #99 (1% budget, 1,536-char cap). Read 2026-12-21 against Claude Code v2.1.353 docs and CHANGELOG.

## Answer

Per-entry cap is no problem: 200–300 chars is far below 1,536. The total budget is the limit. At the 200k-window / 8,000-char fallback, 13 Front Doors at 300 chars plus 50 unchanged Internal descriptions do **not** fit with margin. At a 1M window (Sonnet 5.5 and Haiku 5.5 default) they fit easily. Lucid cannot assume which one the user has.

## Facts, with sources

| Fact | Source |
| --- | --- |
| Listing always contains every skill **name**. When over budget, Claude Code drops **descriptions**, not names. | [skills: Skill descriptions are cut short](https://code.claude.com/docs/en/skills.md#skill-descriptions-are-cut-short) |
| Budget scales at **1% of the model's context window**. | same |
| Truncation order: descriptions of the **least-invoked** skills drop first; most-used keep full text. | same; [settings-reference: skillListingBudgetFraction](https://code.claude.com/docs/en/settings-reference.md) |
| Per-entry cap: combined `description` + `when_to_use` is cut at **1,536 chars**. Configurable via `skillListingMaxDescChars` (default 1536). | [skills frontmatter reference](https://code.claude.com/docs/en/skills.md#frontmatter-reference); settings-reference |
| Cap history: 250 chars before v2.1.105, 1,536 since. | CHANGELOG 2.1.105 |
| Budget overrides: `skillListingBudgetFraction` (default 0.01, range >0..1) or env `SLASH_COMMAND_TOOL_CHAR_BUDGET` (fixed char count). | settings-reference; [env-vars](https://code.claude.com/docs/en/env-vars.md) |
| Env-var doc: "scales dynamically at 1% of the context window, with a fallback of **8,000 characters**". | env-vars |
| Overflow writes a warning to the debug log (`--debug`); `/doctor` shows listing cost and biggest contributors. | skills; CHANGELOG 2.1.178 (truncation warning shows count of affected skills) |
| `/context` Skills row reports the post-budget size since v2.1.196. | skills; CHANGELOG 2.1.196 |
| `disable-model-invocation: true`: description not in context. `user-invocable: false`: description **stays in context** (counts toward budget). | [skills: invocation table](https://code.claude.com/docs/en/skills.md#control-who-invokes-a-skill) |
| `skillOverrides` (`name-only`, `user-invocable-only`, `off`) does **not** apply to plugin skills installed from a marketplace. | skills: Override skill visibility |
| Plugin skills are namespaced (`/plugin:skill`). No doc says plugin skills get a different budget, priority or cap. | skills; plugins-reference |
| Agent Skills spec: `description` max **1,024 chars**. | [agentskills specification](https://github.com/agentskills/agentskills/blob/main/docs/specification.mdx) |

Not stated by any primary source (so unverified): the per-entry format overhead (name, prefix, separators), whether `lucid:`-style prefixes count, and any priority for Front Doors vs Internal skills. The docs treat plugin skills, `user-invocable: false` skills and Front Doors identically for budget purposes; only invocation frequency orders truncation.

## Numbers

Counted from `plugins/lucid/skills/*/SKILL.md` on origin/main (description text, whitespace collapsed):

- 13 Front Doors: 2,114 chars (87–224 each). 50 Internal: 2,867 chars (max 67). Total 4,981. Matches the ticket.
- Names total 1,172 chars (unprefixed). Overhead estimate (assumption): `lucid:` prefix + ~4 separator chars per entry = 63 × 10 = 630, so ~1,800 chars of names/format.

| Scenario | Descriptions | + overhead (~1,800) | vs 8,000 (200k window) | vs ~40,000 (1M window, inferred) |
| --- | --- | --- | --- | --- |
| Today | 4,981 | ~6,800 | 85% | 17% |
| 13 FD × 200 + Internal | 5,467 | ~7,270 | 91% | 18% |
| 13 FD × 300 + Internal | 6,767 | ~8,570 | **107%, over** | 21% |

1M figure is inferred: 8,000 = 1% × 200k tokens × 4 chars/token, so 1M → 40,000. The docs do not print the 1M value. Verify with `/doctor` on a 1M session.

Lucid is not alone in the listing: every other installed skill (user, project, other plugins) shares the same budget. Today's Lucid share alone is already ~85% of an 8,000 budget, so on a 200k window descriptions of least-used Lucid skills may already be dropped, and longer Front Doors worsen it. Dropped descriptions fall on the least-invoked skills: the Internal skills (rarely or never invoked by the model) are the likeliest to lose theirs first, which is harmless. Front Doors invoked often keep text. A seldom-used Front Door would lose its longer description.

## Implications for #128

- 200–300 chars per Front Door is safe on the per-entry cap and on a 1M window.
- On a 200k window, 300 chars overruns by ~570 chars even before other plugins. Margin there needs Front Door ≈ 200 chars or less, or shorter Internal descriptions (FM-009 form is already ≤67).
- Put the routing keywords first in each Front Door; truncation drops whole descriptions, not tails, but the 1,536 cap cuts tails.
- Consider `disable-model-invocation: true` for Internal skills only if they never need model invocation; docs say it removes their descriptions from context entirely (saves ~2,867 + overhead). Not decided here.
- Users can raise `skillListingBudgetFraction` (e.g. 0.02) or `SLASH_COMMAND_TOOL_CHAR_BUDGET`; a plugin cannot set these.
