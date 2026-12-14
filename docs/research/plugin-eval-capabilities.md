# What `claude plugin eval` supports for a "cheap evals" recipe

Scope: ticket [isakhauge/skills#98](https://github.com/isakhauge/skills/issues/98), part of the research map [#97](https://github.com/isakhauge/skills/issues/97). Investigates, against primary sources only, what `claude plugin eval` (Claude Code v2.1.346) supports today for no-skill arms, response reuse, early stop, and cost/turn caps — so the repo's Eval Runner (`docs/spec.md` §8.4, `harness/src/eval/run.ts`) knows what it must build itself.

Primary sources used, in trust order:
1. `claude plugin eval --help` and `claude plugin eval init --help`, run locally, read-only, no model calls.
2. Official Claude Code docs: [Test plugins with evals](https://code.claude.com/docs/en/plugin-evals) and [Plugin commands reference](https://code.claude.com/docs/en/plugins/cli-reference).
3. This repo's own source: `docs/spec.md` §8.4 and `harness/src/eval/run.ts`, at commit `6c47017`.

---

## 1. `--ablation` modes: with-skill vs no-skill arm in one run

**Direct answer:** Yes. `--ablation with-without` runs every case twice — once with the plugin loaded, once with no plugin — in the same invocation, and reports both arms side by side with a delta; `--ablation none` runs only the with-plugin arm.

- Flag: `--ablation <mode>`, modes `none | with-without`.
  - Default is decided per case: `with-without` whenever a plugin resolves (by name, or from the target path); `none` when nothing does, or when the case resumes a transcript via `context.history_file` (such a case is single-arm by default; pass `--ablation with-without` to force the comparison on it anyway).
  - `with-without`: each case runs once per arm, for `runs` (default 3) repeats each, so one case is `2 × runs` agent runs. Graders tagged `arm: with-only` (including the common `tool_used: Skill` check) are excluded from the score and instead reported as a "plugin-fired indicator."
  - `none`: every case runs one arm (with-plugin only); nothing is excluded from scoring, so the same suite can produce a different absolute score under the two modes.
- Output reporting: CLI table columns `CASE WITH W/OUT Δ RUNS COST NOTES` — `WITH` is the with-plugin score, `W/OUT` the no-plugin score, `Δ = WITH − W/OUT` (positive means the plugin helped). The HTML report shows with-plugin runs first, baseline runs after, each with per-grader pass/fail chips. In `--json`/`aggregate-result.json`: `aggregates.meanDelta` (suite-wide), `cases[].aggregates.score` (mean with-arm score), `cases[].aggregates.delta` (with − without; omitted if single-arm or arms aren't comparable), `cases[].arms.with[]` (array of per-run results; the counterpart without-arm runs are reported the same way under the case's arms object).
- This repo's gap: `harness/src/eval/run.ts` always passes `--ablation none` (confirmed at `run.ts` line ~154, and `docs/spec.md` §8.4 line 389), so today the harness never gets a no-skill arm or a `Δ` at all — it only ever asks for the single with-plugin arm.

**Sources:**
- Local: `claude plugin eval --help` (run 2026-12-14, see `--ablation` option text)
- https://code.claude.com/docs/en/plugin-evals (sections "Compare against a no-plugin baseline", "JSON result")
- https://code.claude.com/docs/en/plugins/cli-reference (`--ablation` row in the options table)
- https://github.com/isakhauge/skills/blob/6c47017c9ca9ff88fb1440adf14ebc70f6ebe69c/docs/spec.md#L383-L393 (§8.4 Eval Runner)
- https://github.com/isakhauge/skills/blob/6c47017c9ca9ff88fb1440adf14ebc70f6ebe69c/harness/src/eval/run.ts#L147-L162 (the invocation args, `"--ablation", "none"`)

---

## 2. Reusing a stored no-skill (or old-skill-version) arm's results across runs

**Direct answer:** No. There is no flag to cache, import, or reuse a prior arm's results, and no flag to rerun only one arm — every invocation of `claude plugin eval` with `--ablation with-without` re-executes both arms from scratch.

- The full flag list from `claude plugin eval --help` (local, authoritative) has no cache/import/reuse flag of any kind for agent-run results. The flags present are: `--ablation`, `--allow-real-servers`, `--allow-tools`, `--case`, `-j/--concurrency`, `--disallow-tools`, `--eval-dir`, `--json`, `--judge-model`, `--keep-temp`, `--max-cost-usd`, `--mocks`, `--model`, `--no-publish`, `--no-scaffold`, `--output-dir`, `--publish-report`, `--report`, `--runs`, `--scaffold`, `--tag`, `--threshold`, `--trust-plugin`, `--verbose`. None of these skip or substitute a stored arm's results.
- The one real caching/reuse mechanism that exists is unrelated to the skill/no-skill arms: `type: agent` **MCP mocks** can record a judge-model-generated tool answer once (written under the run's results dir as `mock-recordings/`), and a maintainer copies that recording into `mocks/.replay/<server>/`; later runs then answer that one mocked tool call from the replay file with no model call. This only caches individual mocked MCP tool responses inside a run — it does not cache or import a whole arm's (with-skill or no-skill) agent-run transcript or scores across separate `claude plugin eval` invocations.
- There is also no "old-skill-version" concept at all in the tool: ablation only ever compares "with this plugin" vs "with no plugin," never "with plugin version A" vs "with plugin version B."

**Sources:**
- Local: `claude plugin eval --help` (full options list, run 2026-12-14 — no cache/import flag present)
- https://code.claude.com/docs/en/plugin-evals (section "Mock MCP servers", the `mock-recordings/` and `.replay/<server>/` mechanism)
- https://github.com/isakhauge/skills/blob/6c47017c9ca9ff88fb1440adf14ebc70f6ebe69c/harness/src/eval/run.ts#L79-L83 (the `RunJson` type the Eval Runner parses has no "without"/baseline fields at all today, consistent with it never requesting that arm)

---

## 3. Early-stop on skill invocation, turn caps, token caps, and truncation reporting

**Direct answer:** No early-stop-on-tool-call exists; the only caps are a per-run turn cap and wall-clock timeout (no token cap), and a capped/truncated run is reported via a `partial`/`partialReason` flag at the suite level and a run-level `error` string, not a dedicated "truncated" boolean per run.

- No early-stop mechanism: nothing in the CLI help or docs stops a run the moment the Skill tool (or any tool) is invoked. The closest related features are MCP-mock assertions — `expect:` (guards a mocked tool call's input; a violation aborts the run with score 0) and `abort_when` (prose conditions under which a `type: agent` mock may abort a run) — but both apply only to mocked MCP server calls, not to detecting that the plugin's skill fired and stopping there. A `tool_used: Skill` grader can *detect* that the skill was invoked, but detection doesn't shorten the run.
- Turn cap: `max_turns`, set in `prompt.md` frontmatter or `case.yaml`'s `execution:` block, default `10`, max `200`. No CLI flag overrides it per-invocation (it's a per-case setting). Hitting it is recorded as a run error (e.g. the Eval Runner's `Invocation.error`) and usually lowers the score; the docs explicitly recommend setting it generously and using `--max-cost-usd` as the cost ceiling instead of tight per-run turn limits.
- Timeout cap: `timeout_seconds`, same location, default `300`.
- Token cap: none found. Neither the CLI `--help` nor the docs document any flag or case field that caps tokens per run or per case — only turn count and wall-clock seconds are capped at that granularity. (The suite-wide `--max-cost-usd` ceiling is a dollar, not a token, cap — see Q4.)
- Truncation/capping reporting:
  - Suite level: `partial` (boolean) and `partialReason` (`cost_ceiling` | `interrupted` | `auth_failed`) in `aggregate-result.json`/`--json`, set `true` when the run didn't finish (e.g. `--max-cost-usd` ceiling hit — exit code `2`). This repo's Eval Runner reads exactly this as `json.partial` (`harness/src/eval/run.ts` line ~171) and surfaces it as invocation status `"partial"`.
  - Run level: `cases[].arms.with[].error` (`null`, or a string such as `"timed out after 300s"` when the timeout or turn cap ended the run — the run can still be graded on what it produced), and `cases[].arms.with[].skippedPaidGraders` (`true` when the cost ceiling skipped that run's judge graders specifically, so its score isn't comparable). There is no field literally named `truncated`; `error` plus `skippedPaidGraders` plus the suite-level `partial` together cover what a "truncated: true" flag would.

**Sources:**
- Local: `claude plugin eval --help` (no token-cap flag, no early-stop flag present)
- https://code.claude.com/docs/en/plugin-evals (sections "Runs time out or hit the turn cap", "`prompt.md` fields", "Mock MCP servers" for `expect:`/`abort_when`, "JSON result" for `partial`/`partialReason`/`error`/`skippedPaidGraders`)
- https://github.com/isakhauge/skills/blob/6c47017c9ca9ff88fb1440adf14ebc70f6ebe69c/harness/src/eval/run.ts#L28-L34 (the `Invocation.status` union: `"ran" | "partial" | "skipped" | "failed"`, and `L164-L171` reading `json.partial`)

---

## 4. Per-run cost (USD) and token usage, enough to compute a paired cost delta

**Direct answer:** Partial. The JSON output gives a list-price USD cost estimate at the suite level (`costUsd`) and per-run cost appears in the CLI table/report, but no token-count fields (input/output/cache tokens) are documented anywhere in the JSON schema — so a cost delta between arms is computable in dollars, but not independently verifiable or recomputable from token counts.

- `costUsd` (suite-level, in `aggregate-result.json`/`--json`): "Estimated cost at list price including judge calls," alongside `durationSeconds` (wall-clock) and `claudeVersion`. The docs' own worked example: a 7-case suite at 6 runs each cost $9.59 total (~$1.35/case).
- The CLI summary table has a per-case `COST` column ("a list-price estimate of the model calls"), and the HTML report's per-case view breaks cost out per run, so per-run cost is visible in the human-facing outputs — but the field-reference table for `aggregate-result.json` in the docs only documents the suite-level `costUsd`, not a `cases[].arms.with[].costUsd` or similar per-run field. No per-run cost field name is given in the primary docs, so this repo cannot assume one exists at that granularity for programmatic (JSON) consumption.
- No token fields (prompt tokens, completion tokens, cache-read/cache-write tokens) appear anywhere in the documented JSON schema, CLI help, or docs text. Every cost reference is in USD only, at list price.
- Paired cost delta: because `--ablation with-without` runs both arms in one invocation and (per Q1) the with-arm and without-arm runs are both counted into the same suite's `costUsd`, a harness could get a same-invocation total cost for "both arms combined," but cannot get a clean per-arm cost split from the documented JSON fields alone — doing so would require instrumenting the CLI table/HTML report text rather than `aggregate-result.json`, or computing it indirectly (e.g. by running each arm with `--ablation none` separately and diffing the two suite-level `costUsd` values).

**Sources:**
- https://code.claude.com/docs/en/plugin-evals (sections "Run the suite" for the CLI table's `COST` column, "JSON result" for the `costUsd`/`durationSeconds`/`claudeVersion` field table, "Keep eval costs predictable" for the $9.59/7-case example)
- Local: `claude plugin eval --help` (no `--help` text documents a per-run cost/token JSON field)
- https://github.com/isakhauge/skills/blob/6c47017c9ca9ff88fb1440adf14ebc70f6ebe69c/harness/src/eval/run.ts#L79-L83 (`RunJson` interface the Eval Runner parses only reads top-level `costUsd`, confirming the harness today treats cost as suite-level only, not per-arm)

---

## 5. Per-arm model, judge model, Batch API, prompt-cache discounting, pairwise/reference grading

**Direct answer:** Partial. The judge model is independently selectable (`--judge-model`), but there is one `--model` flag for "the agent under test" with no documented way to set a different model for the with-skill arm than the no-skill arm; there is no mention of the Batch API anywhere in the primary sources; prompt-cache discounting is not discussed for eval cost either; and grading supports reference-transcript comparison (the `baseline` grader) and independent rubric voting (the `llm` grader), but no true pairwise (A/B, single-judge-sees-both-outputs) comparison grader.

- Model per arm: `--model <model>` sets "model for the agent under test," falling back to the case's own `model` frontmatter field, then `ANTHROPIC_MODEL`, then Claude Code's default. This is one setting applied to the run; nothing in the `--help` output, the CLI reference, or the eval-suite reference documents a separate model for the with-plugin arm vs. the no-plugin arm — `--ablation with-without` only varies whether the plugin is loaded, not the model used.
- Judge model: `--judge-model <model>` is separate and documented as "model for `llm` and `baseline` graders," defaulting to "the model Claude Code uses for background tasks" (the docs' CI example pins `--model claude-sonnet-5 --judge-model claude-haiku-4-5`). This matches `docs/spec.md` §8.5 in this repo, which already sets judge model independently (Eval judge = Claude Opus 5.5, Store's missed-trigger judge = cheaper `storeJudgeModel`).
- Batch API: no mention anywhere in `claude plugin eval --help`, `claude plugin eval init --help`, or either fetched docs page. Each run is described as "a real model call on your account" / "a full `claude` child on your own credential" (concurrency via `-j/--concurrency`, 1–8, sharing one rate limit) — there is no indication eval runs go through the Messages Batch API.
- Prompt-cache discounting: not discussed in the context of eval cost or `costUsd` at all. The only prompt-cache mention found in the docs (on the separate `cli-reference` page, about `/reload-plugins --force`) is about session prompt-cache invalidation when reloading plugins interactively — unrelated to eval billing.
- Grading types: six grader types total. `regex`, `tool_used`, `tool_order`, `file_exists` are free/deterministic (transcript- or file-based, no model call). `llm` is a judge-model rubric vote (PASS requires ≥2 of 3 votes) — single-output grading, not pairwise. `baseline` is reference-answer grading: "a judge finds the run satisfies the criteria at least as well as the reference transcript at `baseline_file`" (a `.jsonl` saved in the case directory) — this is a reference-answer/reference-transcript comparison, not a pairwise "which of these two is better" judge call where the judge sees both outputs side by side. No pairwise grader type is documented.

**Sources:**
- Local: `claude plugin eval --help` (`--model`, `--judge-model`, `-j/--concurrency` option text)
- https://code.claude.com/docs/en/plugin-evals (sections "Grade the result" for the six grader types and `llm`/`baseline` definitions, "Run evals in CI" for the pinned-models example, "In model calls" paragraph for "a real model call on your account" / per-case agent-run accounting)
- https://code.claude.com/docs/en/plugins/cli-reference (`--model`, `--judge-model`, `--ablation` rows)
- https://github.com/isakhauge/skills/blob/6c47017c9ca9ff88fb1440adf14ebc70f6ebe69c/docs/spec.md#L394-L400 (§8.5 Models: this repo already separates the Eval judge model from the Store's missed-trigger judge model, consistent with `--judge-model` being independent of `--model`)

---

## What the Harness would have to build itself

Concrete gaps, each tied to the absence of a specific `claude plugin eval` flag/field confirmed above:

- **No-skill arm is not currently requested at all.** `harness/src/eval/run.ts` hardcodes `--ablation none`. To get a no-skill comparison the harness would need to switch to `--ablation with-without`, parse `cases[].arms.with[]` *and* the without-arm runs, and surface `cases[].aggregates.delta` — none of which the current `RunJson` type models.
- **No response/results caching or reuse of a no-skill (or old-skill-version) arm across invocations.** There is no `--cache`, `--import-results`, or equivalent flag. Every invocation that asks for `with-without` reruns both arms in full. A "cheap evals" recipe that wants to pay once for the no-skill baseline and only rerun the skill arm on later runs must be built entirely in the harness: it would need to persist a prior no-plugin arm's scored results itself (e.g. alongside the existing Baseline file mechanism already described in `docs/spec.md` §8.4) and substitute them in instead of invoking `--ablation with-without` again, or run `--ablation none` twice (once "as-is", once with a stripped/no-skill plugin copy) and diff the two reports manually.
- **No "old-skill-version" ablation concept.** The tool only knows "with this plugin" vs. "with no plugin." Comparing skill version N against version N-1 (rather than against nothing) is entirely the harness's responsibility — e.g. by running the suite twice against two staged plugin copies and diffing scores/costs itself.
- **No early-stop-on-skill-invocation.** There is no flag that ends a run as soon as a `tool_used: Skill` condition is met, which would be the obvious cost saver for a pure trigger-accuracy check. The harness would have to implement this itself — for instance by keeping `max_turns` very low on trigger-only cases (an indirect, lossy substitute) or by post-processing transcripts rather than shortening the live run.
- **No token cap, and no per-run token-usage fields in the JSON output.** Only `max_turns` (turn count) and `timeout_seconds` (wall clock) bound a run, and only suite-level `costUsd`/`durationSeconds` are documented in `aggregate-result.json`. A harness wanting a token budget, or wanting to compute cost/latency per token, has no primary-source field to read and would need to derive it from `--verbose`/`--debug-file` trace events (per-message trace, not a structured cost/token field) or give up on token-level granularity.
- **No documented per-run (only suite-level) cost field**, so a clean per-arm, per-run paired cost delta isn't directly available from `aggregate-result.json`. The harness would have to either run each arm separately with `--ablation none` and diff the two suite-level `costUsd` totals, or scrape the CLI table's/HTML report's per-case `COST` column, neither of which is a stable, schemaVersion-governed JSON field.
- **No per-arm model selection.** `--model` is one setting for "the agent under test," with no flag to run the with-skill arm on one model and the no-skill arm on another. A harness wanting that would need to run two separate `--ablation none` invocations (one per model) and combine results itself, since a single `with-without` invocation can't vary the model between arms.
- **No Batch API usage and no prompt-cache discounting in eval cost.** Every eval run is a live, uncached `claude -p` child process billed at list price per the docs; a harness wanting Batch-API-level discounts or deliberate prompt-cache reuse across runs would have to build its own request batching/caching layer entirely outside `claude plugin eval`, since the tool gives no hook for either.
- **No pairwise grading.** Only independent rubric voting (`llm`) and reference-transcript comparison (`baseline`) exist; there is no grader type where the judge sees two arms' outputs side by side and picks a winner. A harness wanting true pairwise comparison (e.g. "which of these two skill versions produced the better answer") would need to implement its own grader that feeds both transcripts to a judge model, outside the six built-in grader types.

**Could not verify from primary sources (and why):**
- Exact per-run JSON field names for cost and token usage beyond the suite-level `costUsd`/`durationSeconds`/`claudeVersion` triad — the docs' field-reference table for `aggregate-result.json` does not list a `cases[].arms.with[].costUsd` or any token-count field, so either it doesn't exist or it exists undocumented; the task's source priority (primary docs over inference) means this is reported as "not found" rather than guessed.
- Whether a token cap can be set at all (via an undocumented case field or environment variable) — nothing in `--help`, `init --help`, or the two docs pages names one, so this is reported as "no such flag found," not "confirmed absent at the implementation level."
- Whether the Batch API is used internally in any way not surfaced to the user — the docs describe billing as "a real model call on your account" / "full `claude` child," which argues against Batch API routing, but no doc explicitly rules it in or out, so this is inference from absence of any mention, not a direct confirmation.
