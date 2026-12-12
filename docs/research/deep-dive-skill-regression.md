# Deep dive: per-skill evaluation and versioning as a regression harness

Second-round research for ticket [#15](https://github.com/isakhauge/skills/issues/15) (deep dive on high-value findings), itself a child of map [#1](https://github.com/isakhauge/skills/issues/1). This doc is findings only — not merged, not a design decision. Branch: `research/deep-dive-skill-regression`.

Assigned lead: **per-skill evaluation and versioning as a regression harness** — a gap no round-one surveyed collection fills (round 1's [`research/collection-survey`](https://github.com/isakhauge/skills/blob/research/collection-survey/docs/research/collection-survey.md) anti-pattern 5: "no collection surveyed stamps a per-skill version a user could pin to or a changelog entry scoped to one `SKILL.md`"). Built on round 1's [`research/skill-evals`](https://github.com/isakhauge/skills/blob/research/skill-evals/docs/research/skill-evals.md), [`research/collection-survey`](https://github.com/isakhauge/skills/blob/research/collection-survey/docs/research/collection-survey.md) and [`research/authoring-guidance`](https://github.com/isakhauge/skills/blob/research/authoring-guidance/docs/research/authoring-guidance.md).

## Summary

1. **`claude plugin eval` has no built-in "per-skill" concept, but is fully scopable to one skill** via directory nesting under `evals/`, the `--case <glob>` and `--tag <tag...>` filters, and a `tool_used: Skill` grader whose `input_match` names the specific skill — which also doubles as cost control (`--tag skill:<name>` re-scores only the skill(s) a PR touched).
2. **`skill-creator` already contains an undocumented regression ledger**, scoped only to trigger-rate/description quality: `history.json`'s `v0`/`v1`/`v2` entries with `grading_result: won|lost|tie` and `is_current_best` are literally a per-skill version lineage with a baseline-comparison decision already built in — it just lives in a throwaway workspace, never committed to a repo.
3. **`wshobson/agents`' `static-score-snapshot.json` is the strongest concrete prior art found in either research round** for a committed baseline file: content-hash-gated, exact-tolerance diffed, built specifically to catch *scorer* drift rather than *skill* drift. Its own docs admit the LLM-judge layer is **not** protected this way yet ("experimental... not checked against human labels").
4. **The statistics of noisy 3-vote judges are the real blocker.** Published methodology (an A/A test plus minimum detectable effect, MDE) shows a naive fixed-threshold regression rule firing false positives at ~20%+, while a paired per-item test on the same data fires 0%. The same math, extrapolated to a realistic 10–30-case per-skill suite, implies an MDE around 15–20 percentage points — this collection's eval suites will reliably catch a skill "broken badly," not a skill "5% worse."
5. **The fork-PR secrets picture changed since round 1, and recently.** GitHub began blocking `pull_request_target` by default on public repos on **2026-12-02** (ten days before this research), closing the option round 1 flagged as "needs confirmation." The compliant design space is now: no privileged run on fork PRs (status quo recommendation), a label-gated trigger, a fork-origin check, or a split `pull_request` + `workflow_run` pair.
6. **A second, independent skill collection has already shipped almost exactly this map's "Lifecycle policy" open item.** `ken-guru/skills` closed a spec (issues [#424](https://github.com/ken-guru/skills/issues/424)/[#436](https://github.com/ken-guru/skills/issues/436)) defining a "Release Unit" (standalone skill vs. suite), per-unit SemVer + changelog, Conventional-Commits-driven release cuts, and tag-based pinning — a directly transplantable design, not a sketch.
7. **A community RFC proposes a skill-specific SemVer mapping** ([`agentskills/agentskills` discussion #415](https://github.com/agentskills/agentskills/discussions/415)) that lines up almost one-to-one with this collection's own eval signal types: contract/behavior breaks → MAJOR, additive capability → MINOR, prompt wording/internal fixes → PATCH.
8. **A credible, cheap attestation pattern exists, but it solves a narrower problem than "trust a fork PR."** GitHub's native Artifact Attestations (Sigstore/Fulcio keyless signing bound to CI workflow identity) can prove a committed scorecard really came from this collection's own CI run on a given commit — tamper-evidence after the fact — but cannot make a *contributor's own locally-run* eval trustworthy, because the contributor controls the very process being attested.
9. **The "OpenAI harness-engineering" citation in `wshobson/agents`' architecture doc overstates its own relevance to eval regression.** A direct fetch of the actual post shows it is about a dev-loop harness (a quality document, lints with embedded remediation instructions, a doc-gardener background agent) for a large agentic coding effort — it contains no scoring formula, no regression definition, and no eval statistics at all. Flag this for the grilling round: don't cite it as prior art for regression methodology.
10. **Net shape recommended below**: a committed, content-hash-gated baseline for deterministic/Linter-level checks (wshobson-style), plus a *separate*, explicitly probabilistic regression gate for LLM-judge checks that reports a confidence interval and the suite's own MDE next to every delta, labels sub-MDE deltas "inconclusive" rather than "pass/fail," and never auto-blocks a merge on judge noise alone — consistent with the map's "Improvement Loop proposes PRs; a human always merges" decision.

## Lead deep dives

### 1. `claude plugin eval` internals and per-skill scoping

Mechanism (from `claude plugin eval --help`, `claude plugin eval init --help`, run locally, and the docs cited in round 1's `research/skill-evals`):

- An eval suite lives under `evals/` (or `--eval-dir`/the plugin manifest's `experimental.evals`), as `**/case.yaml` or `prompt.md` + `graders/*.md`, searched recursively — so nesting `evals/<skill-name>/...` is already supported by the glob, with no special-casing needed.
- **Filtering**: `--case <glob>` filters by case path/name; `--tag <tag...>` is repeatable and filters by tag. Tagging every case `skill:<skill-name>` (plus `trigger`/`quality`) lets a CI job scope a run to only the skill(s) a PR actually touched — this is the concrete cost-control mechanism for "evaluate just this skill," not a separate per-skill directory convention.
- **Grader types**: four free/deterministic (`regex`, `tool_used`, `tool_order`, `file_exists`) and two paid/judge (`llm` — PASS/FAIL rubric, majority of 3 — and `baseline` — "at least as good as" a reference transcript). A `tool_used: Skill` grader with an `input_match` regex on the skill's own name is how a case asserts "the right skill fired" in a multi-skill plugin; under the default `--ablation with-without` baseline arm, this grader is automatically excluded from the score and reported as a "plugin-fired indicator" instead, because it can structurally never pass in the no-plugin arm.
- **CI shape**: `--threshold <0..1>` (default 1.0, i.e. any case below threshold fails the job), `--runs <n>` (default `case.runs ?? 3`), `--max-cost-usd` (hard ceiling, checked before each run launches, exit code 2 on partial), `--trust-plugin` (skip the interactive trust prompt for CI), `--judge-model` (default Haiku-class), `--json [path]` (full machine-readable result), `--concurrency 1-8`. Exit codes are CI-branch-friendly: 0 pass, 1 any failure, 2 partial (cost/auth), 130/143 interrupted/killed.
- **Isolation**: each run gets a fresh temp `$HOME`, no personal `CLAUDE.md`/hooks/MCP servers/other plugins, an environment-variable allowlist, and no network beyond explicitly granted domains — relevant because a CI eval job for this collection would not accidentally inherit a contributor's or runner's ambient configuration.
- **Cost**: round 1 cites a documented worked example of $0.41 for 6 runs (3 with-plugin + 3 baseline) plus judge calls; `--ablation none` halves run count when the baseline delta isn't needed.

Answer to the brief's question ("can cases be per skill?"): **yes, by convention (directory nesting + tags/case-glob filtering), not by a first-class schema field.** The Standard would need to pick and document one of these conventions (this doc proposes tags, §Design sketches A) rather than assume the tool enforces it.

### 2. `skill-creator`'s eval/benchmark and train/test description-optimization loop (source code)

Read directly from the local installed copy (`scripts/run_eval.py`, `scripts/run_loop.py`, `references/schemas.md`, confirmed first-party via the plugin manifest's `"Anthropic"` author field, same provenance round 1 used).

- **Trigger mechanics** (`run_eval.py`): writes a synthetic slash-command file into `.claude/commands/` so the skill-under-test's description appears in `available_skills`, then runs `claude -p <query> --output-format stream-json --include-partial-messages` and watches the stream for a `content_block_start` tool-use event naming `Skill`/`Read` — returning as soon as the first tool-use decision is visible, rather than waiting for the full turn. Each query runs `runs_per_query` times (default 3, in a `ProcessPoolExecutor`), and a query passes when its trigger rate crosses `trigger_threshold` (default 0.5) in the expected direction.
- **Train/test split** (`run_loop.py`'s `split_eval_set`): stratified by `should_trigger`, `random.seed(42)`, `holdout` fraction (default 0.4) held out as test. Each loop iteration evaluates train+test together (for parallelism) but **strips all `test_*` keys from the history object before handing it to the model that proposes the next description** (`blinded_history`) — an explicit, code-level anti-overfitting measure, not just a documented best practice. The final answer is picked by **test** score (`max(history, key=lambda h: h["test_passed"])`), never train score. Defaults: `max_iterations=5`, `num_workers=10`, `timeout=30`.
- **The undocumented regression ledger**: `references/schemas.md`'s `history.json` schema records, per iteration, a `version` (`v0`, `v1`, `v2`, ...), its `parent`, its `expectation_pass_rate`, a `grading_result` of `"baseline"|"won"|"lost"|"tie"`, and `is_current_best`. This is, structurally, exactly a per-skill version lineage with a baseline-vs-candidate decision already made — the gap is that it is scoped only to Improve-mode description iteration, lives at the workspace root (not inside the skill's own directory, not committed to the collection's repo), and is discarded once the interactive session ends. Porting this shape into a durable, committed per-skill ledger (or the Store, per grilling ticket #14) is a near-zero-design-cost win — the schema already exists and already encodes "won/lost/tie against the current best," which is a regression decision rule in miniature.
- **Output-quality schemas** (`benchmark.json`, `grading.json`, `comparison.json`, `analysis.json`): richer than the trigger loop — `grading.json` carries per-expectation `passed`/`evidence`, `execution_metrics` (tool-call counts, errors, output size), `timing` (wall-clock, captured from the *only* place task-completion data is exposed — it cannot be recovered after the fact if not saved immediately), and an optional `eval_feedback` block where the grader itself can flag a weak assertion (e.g. "a hallucinated document that mentions the name would also pass"). `benchmark.json`'s `run_summary` already reports `mean`/`stddev`/`min`/`max` per configuration and a `delta` — i.e. skill-creator already computes the *inputs* a proper statistical test needs (mean, stddev, n) but does not itself run a significance test or report a confidence interval; it hands a human the numbers via an HTML viewer and leaves the judgment call to them.

### 3. `wshobson/agents` committed scorecard baselines and the "harness-engineering" pattern

Fetched directly from the live repo (`gh api -H 'Accept: application/vnd.github.raw' repos/wshobson/agents/contents/<path>`, 2026-12-12).

**`evals/static-score-snapshot.json` + `plugins/plugin-eval/src/plugin_eval/snapshot.py`** — the single best concrete baseline-file precedent found across both research rounds:

- Keyed by `"<plugin>/<skill>"`. Each entry: `digest` (sha256), `static_score`, `sub_scores` (7 named dimensions: `ecosystem_coherence`, `frontmatter_quality`, `harness_portability`, `orchestration_wiring`, `progressive_disclosure`, `structural_completeness`, `token_efficiency`), `composite`, `badge` (`bronze`/`silver`/`gold`).
- **`skill_digest()`**: sha256 over every file under the skill directory (path + content, CRLF normalized to LF so line-ending noise never trips it), *plus* — critically — a second pass that finds cross-skill references in `SKILL.md` using **a frozen copy of the parser's own regex, kept separately so a change to the real parser can't silently move the digest without moving the score too**, and hashes whether each referenced skill exists beside or inside the current one. This is a deliberate anti-gaming design: the digest cannot be fooled by refactoring the scorer in a way that happens to leave the digest-computation path untouched.
- **`compare_snapshot()`**: an entry whose digest changed (or exists on only one side) is **stale** — counted, never failed. An entry whose digest is unchanged but whose `static_score`/`composite`/any `sub_scores` value or `badge` moved by more than `1e-9` is a **diff** — this is what fails the test, because it means the *scoring code* changed, not the skill. A second test asserts the snapshot itself isn't stale (`matched >= 0.5 * (matched + stale)`), catching a baseline file nobody has refreshed in a long time (e.g. after a repo-wide sweep PR).
- This only works because the static layer makes **zero model calls** — exact-float-tolerance comparison is valid precisely because there is no sampling noise to account for. The repo's own `evals/README.md` says so directly: *"The LLM judge and Monte Carlo layers of plugin-eval are experimental. They have not been checked against human labels."* It further names the planned path forward: a trace-based program following **Hamel Husain and Shreya Shankar's error-analysis method** — read real transcripts first, write checks for the failures actually found, and trust an LLM judge only after validating it against human labels — not yet implemented, and explicitly out of scope for the static snapshot mechanism.

**`scorecards/result.schema.json`** — a one-record-per-run schema, directly reusable as most of this collection's Store record shape (ties to grilling #14): `workflow` + `workflow_version`, `harness` + `harness_version`, `model` + `model_id` (the exact reported model vs. the alias asked for), `case_id`, `case_visibility` (`public`/`private` — a direct, ready-made answer to "what from an eval run is safe to let into a public repo"), `passed`, `failed_checks[]`, `cost_usd`, `tokens_in`/`tokens_out`, `wall_seconds`, `run_at`, `runner_version`, optional `error`.

**The "harness-engineering" citation, checked against the source**: `wshobson/agents`' own `ARCHITECTURE.md`/`docs/architecture.md` states "architecture doc explicitly names 'Three mechanical gates ... wired into CI'" and cites [OpenAI's harness-engineering post](https://openai.com/index/harness-engineering/) as the pattern's origin (per round 1's `research/collection-survey`). A direct fetch of that post shows the citation overstates the overlap: the post's actual content is "Humans steer. Agents execute." — a dev-loop harness for a large agentic coding effort built from a ~100-line `AGENTS.md`, custom lints whose error messages embed remediation instructions, per-worktree app instances with live logs/traces, and a recurring "garbage collection" background agent that scans for quality-principle drift and opens small refactor PRs. **It contains no scoring formula, no regression definition, no baseline-comparison mechanism, and no cost/statistics discussion.** Its one stated position adjacent to regression testing is: *"Test flakes are often addressed with follow-up runs rather than blocking progress indefinitely"* — the same "repeat, don't block" instinct this collection's 3-vote judges already apply, but for a different cause (flakiness vs. judge noise) and without any of the surrounding statistical apparatus. **Recommendation: stop citing this post as prior art for eval-regression methodology; its genuinely transferable ideas (lint messages with embedded remediation, "enforce boundaries centrally, allow autonomy locally" as a policy for where gates are strict vs. loose) belong to the Linter/harness-architecture discussion (#13), not to the statistics problem.**

### 4. Statistics for deciding a change is a real regression, given noisy 3-vote judges

Two sources found, both methodologically aligned, neither peer-reviewed (flagged explicitly — see caveat below).

**A/A-test methodology** ([Verne Systems blog](https://blog.vernesystems.com/llm-regression-noise-aa-test)): ran Llama 3.1 8B Instruct on 150 GSM8K problems, two identical arms (10 runs at temperature 0.7, 5 at temperature 0) — any observed difference is noise by construction, and accuracy swung 81.3%–86.0% (4.7 points) with *nothing changed*. On the same data: a naive rule flagging any 3-point gap as a regression fired on **10 of 45 comparisons (22%)**; a **paired test on per-item correctness** (comparing each problem with itself across the two runs, so items both versions got right or wrong contribute zero signal) fired on **0 of 45**. Their recommended procedure, concretely:
1. Freeze the task set (≥150 versioned, ideally programmatically-checkable items).
2. Pin model and provider, with fallbacks disabled; record what was actually used.
3. Repeat every item (5× in their harness; this collection already defaults to 3× via both `claude plugin eval` and skill-creator).
4. Compare per-item, not aggregate totals (a paired test, not a difference-of-means on raw pass rates).
5. **Write the decision rule before seeing the data** — e.g. "a change counts only when the paired test clears 5% significance *and* the gap exceeds the suite's own MDE."
6. Keep an unchanged control arm — if the frozen baseline itself moves, the harness or provider changed, and the comparison is void regardless of what the candidate scored.

**Minimum detectable effect (MDE)**, defined identically by both sources as *the smallest true change an eval catches at a stated significance/power* (5%/80% in both): `MDE = 2.8·√(2v/(k·n))`, where `v` is per-item run variance (mean of `p(1-p)`), `k` = runs per version, `n` = items, and `2.8 ≈ z₀.₀₂₅ + z₀.₂₀ = 1.96 + 0.84`. Worked numbers from the Verne data: 150 items×1 run → 8.15-point MDE; 150×5 → 3.6; 300×5 → 2.6; 500×5 → 2.0; 500×10 → 1.4.

A second, more formal treatment ([tmls.nyc, "PAC-Bayes Eval-Set Sufficiency for LLM Gates"](https://www.tmls.nyc/research/pac-bayes-eval-sufficiency)) recasts the same idea with a **discordance rate `π`** (the share of items where two versions actually disagree) replacing the raw variance term: `δ_MDE ≈ 2.80·√(π/(n+7.85))`, derived from the standard two-sample power equation `n* = (z_{α/2}+z_β)²·(π−δ²)/δ²`. Published benchmarks at `π=0.10`: HumanEval (n=164) ≈ 6.8-point MDE, SWE-bench Verified (n=500) ≈ 3.9, GSM8K (n=1,319) ≈ 2.4, MMLU (n=14,042) ≈ 0.75 — i.e. **MDE shrinks with the square root of suite size**, so a well-known public benchmark's headline numbers are only as precise as its size allows, and smaller is categorically worse, not just "a bit noisier."

**Applied to this collection's realistic scale** (per-skill suites of 10–30 cases): plugging those sizes into the same formula at `π=0.10` gives an MDE on the rough order of **14–21 percentage points** — and the source itself cautions the normal approximation is "unreliable below a few hundred items" at this size, meaning the true MDE for a small suite is probably *wider* than this estimate, not narrower. Two further refinements matter directly for this collection's 3-vote design:
- **Clustering**: when multiple judge votes exist per case (exactly this collection's 3-vote default), the 3 votes are correlated, not independent — the source gives `n_eff = n / (1 + (m−1)ρ)` where `m` is votes per case and `ρ` the intra-cluster correlation. **The 3 votes should be averaged into one bounded per-case score before computing any MDE/CI, with `n` = number of cases, not `cases × 3`** — treating 3 votes as 3 independent samples overstates the suite's real statistical power.
- **Anytime-valid sequential gate**: for CI, where a maintainer wants to react to a strong signal without waiting for a fixed sample and without inflating the false-alarm rate from repeatedly "peeking" across commits, the source describes a nonnegative wealth process `W_t = ∏(1 + λᵢ(uᵢ−m₀))` (a betting martingale against the null `m₀=1/2`) that blocks when `W_t` crosses `1/α`; Ville's inequality keeps the false-alarm rate bounded **at any stopping time**, not just at one pre-chosen `n`. Under a real regression this stops much earlier than a fixed-sample test would; near the decision boundary it costs about the same.

**Compounding noise sources, stated explicitly so the design doesn't address only one**: this collection's eval signal has at least three independent noise sources layered on top of each other — (a) per-call judge disagreement within a single run (round 1's cited 86.6% single-trial consensus vs. an 81% human baseline, from the "Coin Flip Judge" paper), already partly addressed by the 2-of-3 majority vote baked into `claude plugin eval`'s `llm` grader; (b) per-run execution variance, the same prompt producing a genuinely different trajectory on repeated runs (what skill-creator's `runs_per_query=3` and the A/A test above both address by repeating); and (c) item-sampling variance — *which* 10–30 cases happen to be in the suite (what the MDE math above addresses). **A regression rule that only re-votes and re-runs, but never accounts for suite size, is solving (a) and (b) while leaving (c) completely open** — which is exactly the gap this lead targets.

**Caveat, stated plainly**: Verne Systems and tmls.nyc are a technical blog and a conference-adjacent research page respectively, not peer-reviewed venues, and both were read through `WebFetch`'s own summarizing pass rather than the raw page text in full. The underlying mathematics (paired testing, normal-approximation power/MDE formulas, Ville's inequality for e-processes/anytime-valid testing) is standard and independently verifiable, but the specific worked numbers quoted above (8.15pt, 14–21pt, etc.) should be treated as **indicative, not load-bearing**, until this collection reruns the arithmetic itself or — better — runs its own cheap A/A test on one real skill before trusting any borrowed constant (see Open questions).

### 5. The fork-PR secrets problem and safe designs

Round 1 (`research/skill-evals`) flagged as needing direct confirmation: secondary sources claiming GitHub tightened `pull_request_target` restrictions through 2026. **This is now directly confirmed, and the deadline has passed as of this research date (2026-12-12).** Multiple independent sources (dev.to, jedkirby.com, superdevacademy.com, codewithkarani.com, devopsboys.com — no single GitHub changelog URL was opened directly in this pass, see Open questions) agree: GitHub began **blocking `pull_request_target` by default on public repositories on 2026-12-02**, after two "brownout" rehearsal windows on 2026-11-09 and 2026-11-16. Separately, `actions/checkout` was hardened from mid-2026 to refuse known-dangerous fork-checkout patterns under that trigger specifically, regardless of workflow configuration.

The compliant design space, narrowed by this change, is now:
1. **No privileged run on fork PRs at all** (status quo). Free, deterministic graders (`regex`, `tool_used`, `tool_order`, `file_exists`) and the Linter can still run under plain `pull_request` with zero secrets, since they make no model call; `llm`/`baseline` graders cannot, since judging needs the API key.
2. **Label-gated trigger**: `pull_request_target: { types: [labeled] }` so the privileged job only fires after a maintainer reviews the diff and applies a label (e.g. `safe-to-eval`) — must still never check out the fork's own code under that trigger (now also mechanically harder to get wrong, since checkout itself refuses it).
3. **Fork-origin check**: `if: github.event.pull_request.head.repo.full_name == github.repository` inside an otherwise-ordinary `pull_request_target` workflow — converges to option 1's behavior for any external contributor, while same-repo branches keep full privileged behavior.
4. **Split `pull_request` + `workflow_run` pair**: an unprivileged workflow runs the fork's code/tests with no secrets and uploads a results artifact; a privileged `workflow_run` workflow (which always resolves the base branch's own workflow file, never the fork's) downloads that artifact *after* a maintainer-reviewed gate and uses secrets only to run the judge pass over an already-produced, non-executable transcript — never to re-execute anything from the fork.

Given this collection's existing decisions — "Improvement Loop proposes PRs; a human always merges," and the Store/self-diagnosis apparatus living entirely on a maintainer's own machine (per-user SQLite, never committed) — the cleanest fit, reinforcing rather than revising round 1's recommendation, is: **structural/Linter checks on every PR including forks (free, `pull_request`, no secrets); judge-model Evals only post-merge or on a maintainer-reviewed same-repo branch, never on an unreviewed external PR.**

**Local eval attestation** (the brief's "signed hash" idea): GitHub's native Artifact Attestations (`actions/attest-build-provenance`, backed by Sigstore — an ephemeral keypair, a short-lived certificate from Fulcio bound to the OIDC-authenticated workflow identity, logged to a public transparency log) let a CI job sign a results bundle (e.g. `claude plugin eval`'s own `aggregate-result.json`, or a wshobson-style scorecard) so a later step (`gh attestation verify`) can prove *which workflow run, on which commit*, produced it — without the attesting job holding any long-lived secret itself. **The important limit, stated plainly: this authenticates who ran the eval and on what commit; it does not make a contributor's own locally-run eval trustworthy, because the contributor controls the very process being attested** — nothing stops someone from signing a fabricated number on their own machine before opening the PR. The sound use of attestation here is strictly downstream of a maintainer-triggered or merge-triggered run (option 4 above): it protects the committed baseline file from being hand-edited to look like it came from CI, which is a real but *narrower* problem than "can we trust a fork PR's eval claim" — the two are easy to conflate and shouldn't be.

### 6. Per-skill semantic versioning and changelogs

**`ken-guru/skills`** (a different, independently-maintained skill collection) closed a spec addressing almost exactly this map's open "Lifecycle policy" item, with a working precedent rather than a sketch (issues [#424](https://github.com/ken-guru/skills/issues/424), [#436](https://github.com/ken-guru/skills/issues/436), implemented via PR #435):

- **Release Unit**: either a Standalone Skill (its own semver + changelog) or a Skill Suite (one semver shared by every member, mirroring a `plugin.json` version — their Presentation suite's version had sat frozen at `1.1.0` through 54 commits precisely *because* nothing bumped it, which is the concrete motivating failure this spec fixes).
- **Baseline**: standalone skills start at `1.0.0`; a suite forming from several already-existing skills starts at `2.0.0`, not `1.1.0`, specifically so the version number doesn't understate what is structurally a bigger change than a minor bump.
- **Release mechanics**: cut from Conventional Commits the repo already writes; a Release PR collects pending changes, and merging it bumps every copy of each unit's version, writes each unit's changelog, tags the release, and publishes one GitHub Release per unit.
- **Migration rule**: a skill extracted *from* a suite continues from the suite's current version with a **major** bump, because leaving the suite is a breaking rename/removal from the point of view of anyone who depended on the suite.
- **Pinning**: tag-based and free — `npx skills add owner/repo#<unit>-v<version>` installs that exact tag; later `update` calls stay pinned to it.
- **CI enforcement**: a required, repo-wide check keeps every copy of every version (manifest, `SKILL.md` frontmatter, changelog) consistent — the same spirit as `mattpocock/skills`' `check-frontmatter.mjs` from round 1, scoped to versioning instead of frontmatter shape.
- **Harness-agnostic constraint**: any version marker must not break skill loading across the multiple agent harnesses the collection targets (explicitly named: Claude Code, Copilot CLI, Codex, Antigravity) — directly relevant if this collection ever targets more than one harness, per round 1's `research/bun-runtime` and `research/collection-survey` findings about multi-harness adapters (`obra/superpowers`, `wshobson/agents`).

**`agentskills/agentskills` discussion #415** ("RFC: Semantic Versioning (SemVer) Standard for AI Agent Skills", a community proposal, Draft 1, 2026-06-05) proposes a skill-specific SemVer mapping that lines up closely with this collection's own eval signal taxonomy:

- **MAJOR**: a break to the "Skill Contract" — input/output schema changes, renamed parameters, removed output fields, changed execution/auth semantics.
- **MINOR**: additive, backward-compatible — new optional input, new output field/metadata, new capability.
- **PATCH**: contract-preserving — prompt wording improvements, internal refactors, performance, logging, docs, non-breaking bugfixes.

This maps almost directly onto this collection's eval signal types: a `tool_used`/`tool_order`/`file_exists` failure after a change is evidence the *observable behavior* changed (candidate MAJOR — but still needs a human to decide fix-vs-break, per the map's "a human always merges"); an `llm`/`baseline` score moving outside its own MDE with no change in tool usage is evidence for MINOR/PATCH depending on whether capability was added; a Linter-only change with every eval unchanged is PATCH or no bump at all.

**Synthesis for this collection**: treat each `SKILL.md` directory as a Release Unit by default (standalone), with an explicit opt-in "suite" grouping (sharing one version, mirroring a plugin manifest) reserved for skills the taxonomy work (#11) identifies as genuinely coupled — keeping the versioning boundary a *consequence* of the taxonomy decision rather than a competing answer to it.

## Concrete design sketches

### A. Eval case layout per skill

```
skills/<skill-name>/
  SKILL.md
  evals/
    trigger/
      should-trigger-01.yaml   # tags: [skill:<skill-name>, trigger]
      near-miss-01.yaml        # tags: [skill:<skill-name>, trigger], should_trigger: false
    quality/
      case-01/
        prompt.md
        graders/
          criteria.md           # llm grader, concrete PASS/FAIL language
          structure.md          # regex/file_exists grader over generated files
  CHANGELOG.md
```

Every case is tagged `skill:<skill-name>` (plus `trigger`/`quality`) so CI can run `claude plugin eval --tag skill:<changed-skill>` to re-score only the skill(s) a PR touched — this is how "per-skill eval" is realized inside a tool whose own schema is plugin-scoped, not skill-scoped.

### B. Baseline file format (committed)

Two files, deliberately not one, because deterministic and judged scores need different treatment and a false sense of precision on the judged side is worse than none:

`evals/static-baseline.json` — wshobson-style, exact-match regression test for Linter-level/structural scoring:

```json
{
  "<skill-name>": {
    "digest": "sha256:...",
    "frontmatter_score": 1.0,
    "size_score": 0.9,
    "glossary_score": 1.0,
    "composite": 0.95
  }
}
```

CI rule: for every skill whose digest is unchanged, its composite must match within float tolerance (`1e-9`, matching `wshobson/agents`); a mismatch means the Linter/scorer code changed, not the skill — re-run and commit the new baseline, don't treat the PR that happened to trigger the diff as regressing.

`evals/judged-baseline.json` — a probabilistic regression gate, one entry per skill per eval-suite version:

```json
{
  "<skill-name>": {
    "suite_digest": "sha256:...",
    "n_cases": 18,
    "votes_per_case": 3,
    "mean_score": 0.83,
    "ci95": [0.74, 0.90],
    "mde_at_80pct_power": 0.19,
    "baseline_commit": "abc1234",
    "recorded_at": "2026-12-12T00:00:00Z"
  }
}
```

`mde_at_80pct_power` is computed once per suite size via the formula in §4 and stored *alongside* the mean, so anyone reading a PR diff can see immediately whether an observed delta is even detectable by this suite's size, without recomputing statistics by hand.

### C. Regression decision rule (pseudocode)

```python
def classify_delta(baseline, candidate, suite_n, alpha=0.05, power=0.8):
    delta = baseline.mean_score - candidate.mean_score
    if delta <= 0:
        return "no regression (flat or improved)"

    mde = mde_formula(discordance_rate(baseline, candidate), suite_n, alpha, power)
    if delta < mde:
        return (f"inconclusive: delta={delta:.2f} < this suite's own "
                f"MDE={mde:.2f} at n={suite_n} -- suite too small to tell")

    ci_lower, ci_upper = paired_ci(baseline, candidate, alpha)
    if ci_upper < 0:  # whole interval on the "regressed" side
        return "regression: confirmed -- open as a blocking finding for human review"
    return "regression: likely, but the interval straddles zero -- flag for review, don't auto-block"
```

This turns "the number moved" into one of three calibrated states (no regression / inconclusive / confirmed) instead of a single noisy threshold, and — per the map's "a human always merges" — never itself reverts or blocks a merge; it only decides what gets surfaced to the human and how urgently.

### D. CI flow

1. **Every PR, including forks** (`pull_request` trigger, no secrets): Linter + free graders (`regex`, `tool_used`, `tool_order`, `file_exists`) via `claude plugin eval --ablation none --tag skill:<changed-skills>`, path-filtered to skills the PR touched. Compare against `evals/static-baseline.json`.
2. If skill content/frontmatter changed, require `evals/static-baseline.json` to be updated in the same PR, or fail the job — mirrors `wshobson/agents`' "stale snapshot" check, applied at PR time instead of on a schedule.
3. **Judge-model (paid) Evals run only on**: (a) pushes to `main` post-merge, or (b) a maintainer-applied label on a same-repo branch — never on an unreviewed external fork PR, matching GitHub's own December-2026 default and round 1's existing recommendation.
4. The post-merge run updates `evals/judged-baseline.json`, applies §C's decision rule against the *previous* committed baseline, and opens an Improvement Proposal (per the map's pipeline) on "confirmed regression," or a plain informational comment on "inconclusive."
5. Optionally, sign the resulting scorecard/`aggregate-result.json` with `actions/attest-build-provenance` so a later reader (the Store, or a future contributor) can verify a committed baseline update really came from this collection's own CI run on a specific commit, rather than a hand-edited file slipped into a PR.

## Value/cost ratings

| Idea | Value | Cost | Reason |
|---|---|---|---|
| Per-skill case tagging + `--tag`/`--case`-scoped CI runs | High | Low | Pure configuration on a tool already chosen; cuts eval spend roughly in proportion to skills touched per PR |
| wshobson-style content-hash-gated static baseline | High | Low | Fully specified by an existing, inspectable implementation (`snapshot.py`); catches scorer drift with no false positives on ordinary skill edits, by construction |
| MDE-aware judged baseline + 3-state decision rule | High | Med | Needs a small stats routine and explicit alpha/power/clustering choices, but is the one piece that directly closes the "is this noise" gap neither surveyed collection (round 1) nor `wshobson/agents`' own static layer solves |
| Treat `SKILL.md` as a Release Unit (`ken-guru/skills` pattern) | High | Med | Design is already fully specified by a working, closed spec; remaining cost is process (Conventional Commits discipline, a release-PR script) rather than invention |
| Skill-specific SemVer mapping tied to eval signal type | Med | Low | Clarifies which eval signal argues for which bump; still requires a human judgment call, doesn't automate the bump itself |
| Anytime-valid sequential gate for CI | Med | High | Real cost-saving property (stop early on a strong signal without inflating false alarms from repeated peeking) but nontrivial to implement correctly (martingale/betting-function construction) for a small, volunteer-maintained collection |
| GitHub Artifact Attestations on committed scorecards | Med | Low | Cheap, solves a real but narrower problem (tamper-evidence of a committed baseline) — must not be oversold as solving fork-PR trust, which it does not |
| Label-gated `pull_request_target` for privileged eval runs | Low | Med | Technically available but adds attack surface a simpler "no privileged fork runs, ever" policy avoids entirely; only worth it if judge-model signal on external PRs specifically is wanted |
| Porting skill-creator's `history.json` ledger into the Store | Med | Low | Near-direct schema match for a "version lineage" table; mainly needs to move from a throwaway workspace file to something durable and committed/captured |

## Which grilling tickets this affects

- **#9** (anatomy + frontmatter): a per-skill `evals/` directory and a version/changelog pointer become sibling-file or frontmatter-adjacent requirements the anatomy spec needs to reserve space for.
- **#10** (size + atomicity + reuse): the Release Unit concept (standalone skill vs. suite) is a ready, working precedent for when skills must version together vs. independently.
- **#11** (naming + taxonomy): the suite-vs-standalone versioning boundary should be a *consequence* of taxonomy, not a competing decision — flagged so the two tickets don't contradict each other.
- **#12** (language + style): the PATCH-vs-MAJOR SemVer mapping only holds together if the Standard's writing guidance separates "style" edits from "contract" edits — ties the SemVer mapping directly to this ticket's scope.
- **#13** (harness architecture): the full CI flow (§D) and the fork-PR trust boundary are harness-architecture decisions, not an eval footnote — this lead's single biggest point of contact.
- **#14** (Store schema + capture): `wshobson/agents`' `result.schema.json` and skill-creator's `history.json` are two independently-arrived-at per-run/per-version record shapes worth reconciling into one Store schema; `case_visibility: public/private` is a direct, ready answer to "what from an eval run is safe to let into this public repo."

## Open questions

- What per-skill suite size is this collection actually willing to pay for? The MDE numbers in §4 argue for 150–500+ independent cases for solid statistical power; round 1's cost example (~$0.41/6 runs) makes that expensive per skill per PR. The acceptable-suite-size-vs-acceptable-MDE tradeoff is a maintainer cost decision, not a research conclusion.
- Should the 3 judge votes be modeled as correlated within a case (the clustering-correction math in §4) in a first implementation, or is that premature precision for a collection this size? Flag as an over-engineering risk if adopted naively without first checking whether `ρ` is even meaningfully nonzero here.
- Has anyone reproduced the Verne Systems / tmls.nyc numbers independently, or should this collection run its own small A/A test (same skill, same eval suite, two identical runs, nothing changed) before trusting a borrowed MDE constant? This looks like a cheap, high-value first artifact for the Evals harness to produce regardless of which design wins.
- Does `claude plugin eval`'s `--tag` filtering behave as the help text implies once a real plugin bundles several skills with overlapping case tags? Not verified against an actual multi-skill plugin in this research pass — worth a small prototype before the Standard relies on it.
- Is GitHub's 2026-12-02 default `pull_request_target` block final and unconditional, or still rolling out with exceptions for some repo configurations? The sources found here are secondary blogs that agree with each other, but none is GitHub's own changelog entry fetched directly — worth one direct check against `https://github.blog/changelog/` before the CI-design round treats it as settled.

## Sources

- [`isakhauge/skills` issue #15](https://github.com/isakhauge/skills/issues/15), [issue #1](https://github.com/isakhauge/skills/issues/1) (`gh issue view`, 2026-12-12)
- `origin/research/skill-evals:docs/research/skill-evals.md`, `origin/research/collection-survey:docs/research/collection-survey.md`, `origin/research/authoring-guidance:docs/research/authoring-guidance.md` (round-one findings, read via `git show`)
- `claude plugin eval --help`, `claude plugin eval init --help` (run locally)
- `skill-creator` skill (Anthropic, `anthropics/skills`), read from the local installed copy at `~/.claude/plugins/marketplaces/claude-plugins-official/plugins/skill-creator/skills/skill-creator/{scripts/run_eval.py, scripts/run_loop.py, references/schemas.md}`
- [`wshobson/agents`](https://github.com/wshobson/agents): `evals/README.md`, `evals/static-score-snapshot.json`, `scorecards/result.schema.json`, `docs/verified/static-scores.md`, `plugins/plugin-eval/src/plugin_eval/snapshot.py`, `tools/tests/test_static_score_snapshot.py`, `docs/architecture.md` — fetched 2026-12-12 via `gh api -H 'Accept: application/vnd.github.raw' repos/wshobson/agents/contents/<path>`
- [OpenAI, "Harness engineering"](https://openai.com/index/harness-engineering/) — fetched directly 2026-12-12
- [Verne Systems, "LLM regression testing: an A/A test of eval noise"](https://blog.vernesystems.com/llm-regression-noise-aa-test)
- [tmls.nyc, "PAC-Bayes Eval-Set Sufficiency for LLM Gates"](https://www.tmls.nyc/research/pac-bayes-eval-sufficiency)
- [`agentskills/agentskills` discussion #415, "RFC: Semantic Versioning (SemVer) Standard for AI Agent Skills"](https://github.com/agentskills/agentskills/discussions/415)
- [`ken-guru/skills` issue #424](https://github.com/ken-guru/skills/issues/424), [issue #436](https://github.com/ken-guru/skills/issues/436) (`gh issue view --repo ken-guru/skills`)
- On the `pull_request_target` default-block timeline (secondary, not independently cross-checked against GitHub's own changelog — see Open questions): [dev.to — GitHub `pull_request_target` Block: Audit Before Monday](https://dev.to/ali_82f3409ed625e8ba8515b/github-pullrequesttarget-block-audit-before-monday-db2), [James Kirby — GitHub Actions blocks `pull_request_target` from 2 December](https://jedkirby.com/blog/github-actions-pull-request-target-blocked-by-default), [superdevacademy.com — What Is `pull_request_target`...](https://www.superdevacademy.com/en/blogs/github-actions-pull-request-target-blocked-by-default), [Code With Karani — The GitHub Actions Pwn Request](https://www.codewithkarani.com/blog/github-actions-pull-request-target-fork-checkout-pwn-request), [devopsboys.com — GitHub Actions Secrets Not Available in Fork PRs (2026)](https://devopsboys.com/blog/github-actions-secrets-not-available-fork-fix-2026)
- On Sigstore/attestations: [guptadeepak.com — Verified Builds: SLSA Provenance and Sigstore Signing](https://guptadeepak.com/guides/verified-builds-slsa-sigstore/), [stephane-robert.info — Verifying GitHub attestations](https://www.stephane-robert.info/en/docs/github-actions/security/verify-attestations/), [`sigstore/cosign`](https://github.com/sigstore/cosign)

All web sources read 2026-12-12; GitHub repo content read at whatever commit was then current on each repo's default branch (no pinned SHA recorded).
