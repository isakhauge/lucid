# Second-round research: synthesis and ranking

Resolves [Research: second round, deep dive on high-value findings](https://github.com/isakhauge/skills/issues/15). Ranks the ideas from five deep dives by value/cost and maps each to the grilling ticket that decides it. Detail and sources live in the deep-dive files; this file only ranks and routes.

| Code | Deep dive | Branch |
|---|---|---|
| A | Per-skill eval regression | `research/deep-dive-skill-regression` |
| B | Usage signals / Store | `research/deep-dive-usage-signals` |
| C | Trigger precision | `research/deep-dive-trigger-precision` |
| D | Language density | `research/deep-dive-language-density` |
| E | Portability and shipping | `research/deep-dive-portability` |

## Headline facts the grilling sessions must not miss

1. **Skill selection is pure model reading, no retrieval.** Claude Code shows the model each skill's name and description; on overflow it drops descriptions of the *least-invoked* skills first (names kept). New skills start penalised; listing order is undocumented. (B, C)
2. **`attributionSkill` marks a span, not an event.** Counting it as invocations overcounts ~15x; join on actual `Skill` tool calls. (B)
3. **Plugin top-level `bin/` blocks claude.ai/Cowork installs; `bunx` impossible in offline containers.** Ship the Harness as an MCP stdio server. (E)
4. **Fork-PR secrets:** fork PRs get no `ANTHROPIC_API_KEY`; `pull_request_target` is now blocked by default (post Dec 2026). Model Evals in CI run only for same-repo branches or maintainer-triggered runs. (A)
5. **Small eval suites detect only ~15-20 point regressions.** A judged baseline needs a minimum detectable effect and a 3-state rule (pass / regress / inconclusive). (A)
6. **Shouting now hurts.** "CRITICAL: You MUST" overtriggers on current Claude models; emphasis policy is model-version bound, so it is an Eval, not a frozen rule. (D, C)
7. **Compression tolerance is task-shaped** (sequential vs judgment); one token budget for all skills is wrong. Layered negation ("never X, except Y, unless Z") still fails. (D)
8. **Frontmatter: only 6 keys are portable** (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`); `name` rules conflict across 3 first-party sources, so lint the strictest intersection. The open standard's new steward (AAIF) has shipped nothing since 2026-10-22. (E)
9. **Correction:** OpenAI's "harness-engineering" post has no eval/regression content; do not cite it as prior art for regression testing. (A)

## Ranked ideas

Value/cost: H = high, M = medium, L = low.

### Tier 1: high value, low cost (adopt by default unless grilling rejects)

| Idea | Src | V/C | Decides in |
|---|---|---|---|
| Strictest-intersection frontmatter profile as Linter data; named composable profiles (`portable`, `claude-code`) | E | H/L | Decide skill anatomy and frontmatter rules |
| Description grammar: what / when / not-for clauses, lintable | C | H/L | Decide skill anatomy and frontmatter rules |
| Description-collision Linter rule (input-schema substitutability + verb veto + local embeddings) | C | H/L-M | Decide skill anatomy and frontmatter rules; Decide harness architecture |
| Task-type density budget (sequential / mixed / judgment) | D | H/L | Decide size, atomicity and reuse rules; Decide the language and style rules |
| Layered-negation structural detector | D | H/L | Decide the language and style rules |
| Glossary format + "Flagged ambiguities" log, enforced by a single-file Bun engine | D | H/L | Decide the language and style rules; Decide naming grammar and domain taxonomy |
| Per-skill eval case tagging + scoped CI runs | A | H/L | Decide harness architecture |
| Content-hash-gated static baseline | A | H/L | Decide harness architecture |
| One-version fan-out to many manifests (`.version-bump.json` pattern) | E | H/L | Decide harness architecture |
| Hook-time single-row capture + span-based `attributionSkill` join | B | H/L | Decide Store schema and data capture |
| Outcome-signal table (correction / retry / denial / interrupt) | B | H/L | Decide Store schema and data capture |
| PrefixSpan mining of uncovered workflows (Skill Suggestion source) | B | H/L | Decide Store schema and data capture |

### Tier 2: high value, medium cost (the differentiators)

| Idea | Src | V/C | Decides in |
|---|---|---|---|
| MCP stdio Harness server exposing lint / eval / store to Authoring Skills | E | H/M | Decide harness architecture |
| Collection-wide trigger eval (confusion matrix across siblings) | C | H/M | Decide harness architecture |
| MDE-aware judged baseline + 3-state decision rule | A | H/M | Decide harness architecture |
| SKILL.md as a release unit (per-skill SemVer) | A | H/M | Decide skill anatomy and frontmatter rules |
| Compress-then-verify loop (rewrite, keep only if Evals hold) | D | H/M | Decide the language and style rules |
| Emphasis policy as a re-runnable Eval | D | H/M | Decide the language and style rules |

### Tier 3: worth it, later or cheaper variants

| Idea | Src | V/C | Decides in |
|---|---|---|---|
| Description optimisation loop to Improvement Proposals (reflection + Pareto gate: own trigger rate vs collection collision) | C | M-H/M-H | Improvement Loop (fog) |
| Spec-drift watcher (scheduled Action on the standard's repo) | E | M-H/L | Decide harness architecture |
| Session-end reconciliation pass; MinHash/SimHash prompt fingerprints | B | M-H/L | Decide Store schema and data capture |
| Missed-trigger audit: embedding + BM25 first pass, LLM judge second | B | M/L then M/M | Decide Store schema and data capture |
| Skill-signal-to-SemVer mapping; skill-creator `history.json` ledger in the Store | A | M/L | Decide Store schema and data capture |
| Pushy-vs-plain description wording test on current models | C | M/L | Decide the language and style rules |
| Warn-only, baseline-relative prose metrics | D | M/L | Decide the language and style rules |
| Artifact Attestations on scorecards | A | M/L | CI design (fog) |
| Anytime-valid sequential CI gate | A | M/H | CI design (fog) |
| Compiled per-OS binaries in the plugin | E | M/M-H | Decide harness architecture |

### Ruled out

- `bunx` from npm as shipping path: no network in claude.ai/API containers. (E)
- Label-gated `pull_request_target`: low value, blocked by default. (A)
- A fixed "safe skill count" (10-20 / 40-50): traced to an unverified blog claim. (C)

## Emergent architecture (for the grilling sessions to accept or reject)

The ideas compose into one shape: a **Bun MCP stdio server** is the Harness. It owns the Linter (frontmatter profiles, description grammar and collisions, glossary, language rules), the Eval Runner (wrapping `claude plugin eval` with per-skill tags, content-hash static baselines and MDE-aware judged baselines), and the **Store** (hook-time capture, outcome signals, span-correct attribution). Authoring Skills call it as tools. The Store feeds two consumers: the Improvement Loop (weak skills, missed triggers, compress-then-verify, description optimisation, each ending in a human-merged Improvement Proposal) and the Skill Suggestion pipeline (PrefixSpan over uncovered workflows, fingerprint clusters).
