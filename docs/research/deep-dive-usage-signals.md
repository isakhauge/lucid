# Deep dive: turning Claude Code telemetry into per-skill quality metrics

Ticket: [#15](https://github.com/isakhauge/skills/issues/15) — second-round deep dive. Parent map: [#1](https://github.com/isakhauge/skills/issues/1).

Lead: the foundation of the Improvement Loop and Skill Suggestions — can Claude Code's existing signals (no new instrumentation, no Anthropic API spend beyond budget-capped Evals) support a per-Skill quality score, an idle-time missed-trigger detector, and a Skill Suggestion miner, all backed by a per-user SQLite Store?

Inputs carried forward: [`research/telemetry-signals`](https://github.com/isakhauge/skills/blob/research/telemetry-signals/docs/research/telemetry-signals.md) (issue #7), [`research/bun-runtime`](https://github.com/isakhauge/skills/blob/research/bun-runtime/docs/research/bun-runtime.md) (issue #8).

GLOSSARY.md does not exist on `main` yet; terms below (Skill Standard, Harness, Linter, Eval, Store, Improvement Loop, Improvement Proposal, Skill Suggestion, Authoring Skill) are used per the definitions in issue #1's Notes.

## Summary

- `attributionSkill` on an assistant record is not a one-shot "this message invoked a skill" flag — direct inspection of a real local transcript (field names and counts only, no content) shows it set `non-null` on 31 of 83 assistant records in one session against only 2 explicit `Skill` `tool_use` blocks, meaning it marks every assistant turn for the duration of an *active skill span*, not just the triggering turn. This makes it the right join key for "which skill owns this turn," but it needs a span-closing rule (see Lead 1).
- Claude Code's own skill-selection mechanism is **not retrieval**: the model reads every skill's name+description text in its own context and decides by language understanding, with no embedding model, classifier, or similarity score anywhere in the live path. That means "a skill that should have fired but didn't" can never be observed directly — it has to be reconstructed by an external, offline judge that re-runs the same description-matching decision outside the live session (Lead 6).
- `toolUseResult` on a Skill invocation's own tool-use record carries the compact shape `{commandName, success}` (confirmed on a real transcript) — a direct, cheap boolean the Store can read without touching `is_error` reasoning on nested tool calls.
- Outcome signals cluster into five families observable from transcript + hooks alone, each with a concrete detection rule: denial, error, correction, interrupt/abandonment, and retry (Lead 3). None require content capture — all are booleans, enums, or counts already present on existing fields.
- Missed-trigger detection and uncovered-workflow mining both want the same primitive — a compact, content-free representation of a prompt or a tool-call sequence — and the literature converges on the same two tools for it: embedding cosine similarity for "is this prompt close to a skill's description," and sequential-pattern mining (PrefixSpan) for "is this tool-call sequence a recurring unserved pattern."
- Three LLM-observability products (Langfuse, Arize Phoenix, OpenLLMetry/OTel GenAI conventions) have already solved "turn implicit behavior into a quality signal" at a mature product level; their vocabulary (behavioral/conversational/outcome signals, a dedicated friction evaluator, a `gen_ai`/`invoke_agent`/`execute_tool` span taxonomy) maps almost one-to-one onto Claude Code's own hook/transcript fields, which is strong independent validation that this is the right signal set, not a novel guess.
- `claude plugin eval`'s existing `--judge-model`/`--max-cost-usd` pattern (cheap judge for triggers, `--max-cost-usd` as an estimate ceiling, not a hard cap) is the template to reuse for a missed-trigger or Skill Suggestion judge pass, including its documented failure mode (a mid-run budget cut can produce a result that reads as "passing" if not surfaced as incomplete).
- A concrete `bun:sqlite` schema (9 tables, 1 FTS5 virtual table) and a 4-stage ingest pipeline (hook-time capture → session-end transcript reconciliation → nightly batch judge pass → materialized daily rollups) covers all of the above with idempotency built on `(transcript_path, last_uuid)` checkpoints rather than byte offsets, since JSONL files are append-only but can be rewritten by compaction.
- Everything proposed here fits the Store's own privacy floor from round one (issue #7): no raw prompt or tool-body content is persisted; clustering and similarity use locality-sensitive hashes (MinHash/SimHash) or a local, non-Anthropic embedding model, so prompt content never has to leave the user's machine to be feature-ized, and nothing paraphrased by a judge model is stored without that judge call being Eval-budget-capped per the map's existing Evals design.

## Lead deep dives

### 1. `attributionSkill` semantics and reliability

**Mechanism.** Per round one (issue #7, confirmed directly against a real transcript for this task): `attributionSkill` is a string field on `type: "assistant"` records, alongside sibling attribution fields `attributionAgent`, `attributionMcpServer`, `attributionMcpTool`, `attributionPlugin`. Direct inspection of this session's own transcript (`~/.claude/projects/<project>/<session>.jsonl`, field names and counts only — no content reproduced) shows:

- 83 `assistant` records total, 31 with non-null `attributionSkill`.
- Only 2 `Skill`-named `tool_use` blocks appear across those same 83 records (the other `tool_use` names seen: `Agent` ×12, `Edit` ×11, `mcp__fastsh__run` ×8, `mcp__fastsh__run_batch` ×7, `Write` ×7, `AskUserQuestion` ×3, `ToolSearch` ×1, `Bash` ×1).

31 ≫ 2 rules out "`attributionSkill` is set only on the message that calls the Skill tool." The field is set for the whole run of assistant turns that happen *while a skill's instructions are in effect* — i.e. it is a span marker, not an event marker. This is consistent with the documented behavior that "once loaded, a skill's text stays in the conversation" (see Lead 6's sourcing on skill-loading mechanics): the attribution presumably tracks whichever skill's context is currently driving the turn, and should be expected to persist until either another skill/agent/plugin claims attribution or the turn closes with no skill active.

**Reliability implications for a Harness:**
- Counting "invocations" by counting `attributionSkill`-non-null *records* overcounts badly (31 vs. 2 "real" invocations in this sample — roughly 15x). The Store must detect **span boundaries**: a new invocation starts when `attributionSkill` changes value (including null→value and value→different-value), not on every record where it's set.
- A `Skill` `tool_use` block is the authoritative "Claude decided to invoke this skill" event; `UserPromptExpansion` and `PreSkillShellCommand`'s `command_name` are the authoritative "user/scheduler decided" events (round one, issue #7). `attributionSkill` spans should be anchored to the nearest preceding one of these three, and any `attributionSkill` span with no such anchor in the same session is itself a data-quality signal worth flagging (e.g. attribution carried over from a compacted/resumed context).
- Because `isSidechain`/`parentUuid` and (per the Agent SDK) `parent_tool_use_id`/`agent_id` thread subagent transcripts back to the invoking tool call, and a subagent's own transcript lives in a nested `subagents/` folder beside the parent (confirmed present on disk for this session: `<session>/subagents/agent-<id>.jsonl`), a skill invoked from inside a subagent needs its own span tracked in *that* file and then rolled up to the parent session — attribution should not assume one session ID is one invocation boundary.
- New finding this round, not in the round-one doc: the `Agent` tool's own `toolUseResult` shape is `{agentId, canContinueAgent, canReadOutputFile, description, isAsync, outputFile, prompt, resolvedModel, status}` (confirmed on the same transcript). `status` is a direct success/failure signal for delegated subagent work, and matters wherever a Skill's own instructions route to the `Agent` tool rather than doing the work inline — the Store should treat a Skill-attributed `Agent` call's `status` as part of that skill's own outcome, not a separate thing.

**Cost/risk.** Zero marginal cost — this is pure transcript parsing, no API calls. Risk is entirely in span-boundary logic: get it wrong and every metric downstream (invocation counts, median duration, cost-per-invocation) is off by the same multiplier this sample showed (~15x). This should be the first thing a Harness unit-tests against synthetic fixtures, not something inferred once and trusted.

### 2. Hook events: `UserPromptExpansion`, `PreSkillShellCommand`, `PostToolUse` on `Skill`, `Stop`/`SessionEnd`

Round one (issue #7) already documents the payload shapes in detail; this pass focuses on what's new or sharper for a Harness implementation:

- **`UserPromptExpansion`** is the only event that sees a direct `/skillname` invocation, because that path bypasses `PreToolUse` entirely. For the Store, this is the cleanest `invoked_by: "user"` signal and should be preferred over inferring user-invocation from transcript parsing alone, since the hook fires synchronously and can be logged with a stable `session_id`/`transcript_path` pair before anything else happens.
- **`PreSkillShellCommand`**'s `invoked_by` field (`"user"` / `"claude"` / `"other"`) is the single richest attribution field in the whole hook surface, because it's the only one that distinguishes a subagent *preloading* a skill (`"other"`) from a direct user or Claude decision. A Store that only reads the transcript will see a Skill tool_use and know Claude called it, but won't know whether that call was itself scaffolded by a subagent definition rather than decided fresh — `invoked_by: "other"` is the tell.
- **`PostToolUse`** matched on `tool_name == "Skill"` is where `duration_ms` and the raw `tool_response` are available *before* they're written to the transcript (or in case the hook config disables transcript persistence) — this is the natural place for hook-time capture (see ingest pipeline, below), because it gives the Store a chance to log an invocation's outcome even in a session that gets interrupted hard enough that the transcript's own `Stop` bookend never fires.
- **`Stop`/`SubagentStop`** write their own outcome back into the transcript as a `type: "system"` record. Confirmed on a real transcript: `subtype: "stop_hook_summary"`, with `level`, `hookInfos`, `hookErrors` (an array; empty in all 4 observed instances this session) — i.e. "did any Stop hook itself fail" is already a boolean-countable field (`hookErrors | length`), independent of whether the turn's *work* succeeded.
- **`SessionEnd`**'s `reason` (`clear`/`resume`/`logout`/`prompt_input_exit`/`other`) is the field that distinguishes a session that ended because the user was done from one that was interrupted mid-task — `prompt_input_exit` co-occurring with an open (unclosed) skill span is a strong abandonment signal distinct from an in-skill `Interrupt` event, and the Store should track both as separate abandonment subtypes since they likely correlate differently with skill quality (a `prompt_input_exit` is ambiguous — could be any reason — while an `Interrupt` with `source: "user"` while a skill span is open is close to unambiguous).

**Cost/risk.** Hooks run synchronously on the Claude Code critical path; a Store writer that's slow (e.g. doing anything beyond an `INSERT` into a WAL-mode SQLite file) will add latency to every tool call the hook matches. The Harness design should keep hook-time writes to single-row, single-table appends only, deferring any joins/aggregation to a background or session-end pass (see ingest pipeline).

### 3. Outcome signals per invocation

Combining the fields above into concrete, content-free detection rules for a skill invocation span (from its anchoring event — `Skill` tool_use, `UserPromptExpansion`, or `PreSkillShellCommand` — to its close):

| Signal | Detection rule | Fields used |
|---|---|---|
| Success | span closes with no error, no denial, no interrupt, no correction inside it | absence of the below |
| Tool error | any `tool_result.is_error == true` on a tool call inside the span | `is_error` |
| Denial | `permissionDecision.decision == "reject"` or `toolDenialKind` set on a tool call inside the span | `permissionDecision`, `toolDenialKind` |
| Correction | a) `toolUseResult.userModified == true` on an edit produced inside the span, or b) the user's next text turn arrives within the same `promptId`/turn window without an intervening successful `Stop` | `userModified`, `promptId`/`turnPosition` |
| Interrupt/abandonment | `Interrupt` hook with `source: "user"` while the span is open, OR `toolUseResult.interrupted == true` on a backgrounded command inside the span, OR `SessionEnd.reason == "prompt_input_exit"` with the span still open | `Interrupt.source`, `interrupted`, `SessionEnd.reason` |
| Retry | the same skill's anchoring event (`Skill` tool_use / `command_name`) recurs within N turns of a prior span for the same skill in the same session, especially right after that prior span closed with error/denial | repeated spans, same `skill` value |
| Rework | a file touched inside the span is edited again (by the user or a later skill-less turn) within the same session shortly after the span closes | `filePath` reappearing across edit results, outside the span |
| Cost/efficiency | per-span delta of `totalCostUSD`/`totalToolDuration` (session-level rollups, differenced across span boundaries) or hook-captured `duration_ms` per tool call summed within the span | `totalCostUSD`, `totalToolDuration`, `duration_ms` |

**Evidence this is the right signal family, not a guess.** Arize's Phoenix ships a pre-built `UserFrictionEvaluator` that explicitly targets "expressed corrections, retries, frustration, and challenges" as one scored dimension — the same cluster as "Correction"/"Retry" above — and documents the same caveat worth carrying into this Harness: absence of friction does not prove success, because "users often abandon conversations without saying why" (source: Arize glossary, "Agent Feedback Loop"). Langfuse's own taxonomy separates "behavioral" (retry, copy, skip), "conversational" (rephrase, escalate-to-human), and "outcome" signals, and notes that purely conversational signals (a rephrased question) have no discrete event to hook — they can only be recovered by having an LLM-judge read the conversation after the fact. That maps directly onto why "Rework" and some "Correction" cases above need a batch reconciliation pass rather than a pure hook-time capture (see ingest pipeline, stage 2).

**Cost/risk.** All of the above are derivable from already-captured fields; the only genuinely ambiguous one is "Correction" case (b) and "Rework," both of which need a short look-ahead window after a span closes rather than being decidable at the moment the span closes — this pushes naturally toward a two-phase ingest (hook-time + session-end reconciliation), not a single pass.

### 4. Missed-trigger detection

**The core constraint, confirmed from primary sources this round:** Claude Code's skill selection is not a retrieval system. At context build time, Claude Code injects every available skill's `name` + `description` as plain text into the Skill tool's definition in the system prompt; when a prompt arrives, the model itself — using its own language understanding, not an embedding model, classifier, or similarity score — decides which (if any) skill descriptions match. (Sources: multiple independent write-ups converge on this; see Sources below. No Anthropic doc was found claiming an embedding-based pre-filter exists in the live path.) Two secondary mechanics matter for detection design:
- With many skills loaded, Claude Code drops descriptions for the *least-invoked* skills first under context pressure, and after compaction only the 5 most-recently-invoked skills' content is re-attached (capped at 5,000 tokens each, 25,000 total). A skill that's rarely invoked is therefore *structurally* more likely to be missed later in a long session, independent of whether its description is good — a confound any missed-trigger metric needs to control for (e.g. by conditioning on recency-in-context, not just description quality).
- Because the decision is made by the model reading text, there is no live score to subpoena after the fact. A live transcript can tell you a skill was *not* invoked on a given turn, but never *why* — whether the model never considered it, considered and rejected it, or it had already been dropped from context.

**Design: an offline, external audit, not a live capture.** Since nothing in the live path can be queried for "how close did we get," the only honest way to build a missed-trigger signal is to re-run the same kind of judgment externally and compare:
1. **Cheap first pass — embedding cosine similarity.** Embed the user's prompt text (ephemerally, in-process, never persisted — see ingest pipeline) and every currently-registered skill's `description` text with a local or small embedding model; compute cosine similarity for each skill not invoked on that turn. Flag any pair above a calibrated threshold (searches above converge on ~0.7 as a typical starting point for cosine thresholds, but note this is corpus-dependent and needs local calibration, not a hardcoded constant) as a **candidate miss**.
2. **Second pass — a budget-capped LLM judge**, reusing the exact pattern `claude plugin eval` already ships: a cheap judge model (e.g. the same tier used for Eval "triggers" per issue #1's Decisions) is shown the prompt text and the candidate skill's description and asked the same question Claude itself would have asked — "would this skill's description plausibly have matched this request?" — with `--max-cost-usd`-style budget enforcement. This is the same shape as the validated `validate-judge` pattern found in the ecosystem (judge agreement, kappa, TPR/TNR measured against human labels) — i.e. this isn't a new judge-reliability problem, it's the same one the Evals ticket (#5) already solved for a different question.
3. **Known limitation to carry into the Standard:** pure cosine similarity will systematically miss cases where the embedding model underweights a rare but decisive term in a skill's description (a documented RAG failure mode) — a hybrid first pass (cosine + a cheap lexical check, e.g. FTS5 BM25 over skill descriptions, see schema below) catches more candidates for the same judge budget, at near-zero extra cost since skill descriptions are small, public, and already on disk.

**Fit with the map.** This sits squarely inside "Research gates strategy... Skill Suggestion sources: session transcripts, taxonomy gaps..." — a missed trigger is really a taxonomy-gap signal observed through a specific lens (an existing skill nearly matched but didn't fire), distinct from the uncovered-workflow mining in Lead 5 (no existing skill is even close). Both should land in the same Skill Suggestion idea-inbox but tagged with different `source` values.

**Cost/risk.** The embedding pass is free if done with a local model (no Anthropic spend, no network egress for prompt content). The judge pass is real money and must respect the existing Evals budget cap design; given the documented `--max-cost-usd`-is-an-estimate-not-a-hard-cap caveat, the Harness should surface "judge pass stopped early, N candidates unvalidated" explicitly rather than silently treating an incomplete pass as "no misses found."

### 5. Mining repeated uncovered workflows for Skill Suggestions

**Mechanism.** Treat each session's tool-call sequence — filtered to turns where `attributionSkill` is null (i.e. not already inside a skill's span) — as a sequence over an alphabet of tool names (`Read`, `Edit`, `Bash`, `Grep`, `mcp__*`, etc., optionally refined by a coarse argument shape rather than raw argument content, e.g. "Bash command matching a test-runner pattern" vs. the literal command string). Run a sequential pattern mining algorithm — PrefixSpan is the standard pattern-growth choice here, recursively projecting the sequence database and growing frequent subsequences without the combinatorial blowup of Apriori-style candidate generation — with a minimum-support threshold across *sessions* (not just occurrences), so a pattern only counts if it recurs across multiple distinct sessions, not just repeated within one long session. This is directly analogous to prior art: a 2026 paper on accelerating LLM agents explicitly applies PrefixSpan to recurring tool-invocation subsequences to find optimizable patterns, and a separate large-scale UI/system-log paper (AgentOS) uses the same technique to find repetitive workflows worth turning into "optimized macros or background services" — i.e. "mine frequent subsequences, promote the frequent ones to a reusable unit" is an established pattern, not a novel risk.

**Pairing with prompt clustering.** A frequent tool-call subsequence alone ("Read, Grep, Edit, Bash" three times across five sessions) doesn't tell a human reviewer what the workflow *is for*. Pairing the mined sequences with the prompts that preceded them, clustered, gives a labeled candidate: industry intent-discovery pipelines (Leena AI's glossary, and several ACL/arXiv intent-mining papers) use exactly this shape — unsupervised clustering (classically k-means/agglomerative over static embeddings, now increasingly LLM-assisted clustering such as NILC) over utterance logs to surface "gaps like missing bot intents." The same shape applies directly: cluster the prompts that immediately preceded an uncovered-but-frequent tool sequence, and the cluster centroid (or a short LLM-judge paraphrase of a sample from it, generated at capture time then discarded per the privacy floor) becomes the human-readable description of the candidate Skill Suggestion.

**Privacy-preserving implementation detail (this round's addition, not in round one).** The Store's existing rule — never persist prompt or tool-body content — initially looks like it rules out prompt clustering entirely. It doesn't: locality-sensitive hashing (MinHash for Jaccard/set-resemblance similarity over shingled tokens, SimHash for cosine-like similarity over a fixed-width fingerprint) lets near-duplicate/near-similar grouping happen from compact hashes/fingerprints computed once at capture time and then discarded-from-source — the Store only needs to keep the fingerprint (a 64-bit SimHash value, or a small MinHash sketch), not the text that produced it. This is the same technique behind Google's FLoC cohorting and multiple "dedupe LLM training data locally, no embeddings, no API keys" tools found in the ecosystem — mature, well-understood, and (per one independent paper found this round) *not* a hard privacy guarantee on its own against a determined adversary who already has candidate texts to test ("LSH does not guarantee privacy," arXiv 2302.13635) — which matters for the Standard's wording: SimHash/MinHash sketches should be described as a *content-minimization* measure, not a cryptographic privacy guarantee, if the Store's threat model ever needs to be precise about what "anonymised" means.

**Fit with the map.** This is the most direct, concrete answer to the map's explicitly open "Skill Suggestion pipeline: transcript mining method... dedupe and ranking" question (Issue #1, "Not yet specified"). PrefixSpan support count is a natural ranking signal (more sessions hit the pattern → higher priority); the MinHash/SimHash fingerprint gives the dedupe key (two mined patterns whose preceding-prompt clusters collide are the same suggestion, surfaced twice).

**Cost/risk.** Mining itself is free (pure SQL/algorithmic work over already-captured tool-name sequences). The optional LLM-paraphrase-at-capture-then-discard step is the only part that costs money and should be Eval-budget-capped and rate-limited (e.g. only paraphrase a cluster once it crosses the same cross-session support threshold used for ranking, not on every occurrence).

### 6. Prior art: Langfuse, Arize Phoenix, OpenLLMetry/OTel GenAI conventions

**Langfuse.** Models all feedback — explicit (thumbs, ratings, comments) and implicit (retries, accepted suggestions, copy-to-use, rephrase, escalate-to-human) — as `scores` attached to a trace, an observation, or a whole `session` (traces sharing a `session_id` group together, and annotation queues accept whole sessions for human review). Notably, Langfuse's own docs concede that purely conversational signals (a user re-asking the same question differently) have *no discrete event to catch* — they can only be recovered by running an LLM-as-a-judge over the conversation text after the fact, which is the same justification this doc gives for the batch-reconciliation stage in the ingest pipeline below.

**Arize Phoenix.** Ships a pre-built `UserFrictionEvaluator` returning a binary `{friction, no_friction}` label plus an LLM-judge explanation, explicitly built to catch "corrections, retries, frustration, and challenges" — nearly a direct description of the "Correction"/"Retry" rows in Lead 3's table. Phoenix's own glossary explicitly recommends *starting* with implicit signals precisely because "they are free and already happening" — the same argument for why this Harness should build on hooks/transcripts before reaching for anything that costs API spend.

**OpenLLMetry / OTel GenAI semantic conventions.** A shared, vendor-neutral `gen_ai.*` span/attribute namespace (`gen_ai.request.model`, `gen_ai.usage.input_tokens`, span operations `chat`/`invoke_agent`/`execute_tool`/`embeddings`) that multiple backends (Langfuse, Phoenix, self-hosted stores) can all ingest from one instrumentation pass. As of this research pass, every `gen_ai.*` field sits at the lowest ("Development") stability rung — i.e. it's real and growing but not frozen. This is directly relevant to the already-decided "opt-in OTel" channel from round one (issue #7): a future-looking Store schema should keep its own column names close to (or at least mappable to) `gen_ai.*` naming (e.g. this doc's `skill_invocations.duration_ms` ≈ `gen_ai.client.operation.duration`, `skill_invocations` itself ≈ an `execute_tool`/`invoke_agent` span) so that if the Harness ever also exports OTel, the two representations stay reconcilable rather than diverging into separate vocabularies — a problem OpenLLMetry's own ecosystem is shown (via a linked GitHub issue) to still be working through for its own legacy span shape vs. the newer conventions.

**Fit with the map.** This lead is less "a new mechanism to adopt" and more "independent validation that the mechanism this doc proposes (transcript+hook-derived implicit signals, no new instrumentation, judge-based reconciliation for the undetectable cases) is the same one mature LLM-observability products converged on separately" — it derisks the overall Improvement Loop design rather than adding a new piece to it.

## Concrete design sketches

### `bun:sqlite` schema

Per-user Store at e.g. `~/.skills-harness/store.sqlite` (per the map's "per-user SQLite Store outside the repo" Note; see round one's `bun:sqlite` findings on WAL mode, the `~` path-expansion bug ([oven-sh/bun#5417](https://github.com/oven-sh/bun/issues/5417) — expand `~` in Harness code regardless of platform), and the unconfirmed-but-likely-fine FTS5 support that should be smoke-tested before relying on it).

```sql
-- One row per Claude Code session this machine has run the Harness's hooks in.
CREATE TABLE sessions (
  session_id        TEXT PRIMARY KEY,   -- transcript's sessionId
  cwd_hash          TEXT NOT NULL,      -- hash of cwd, not the path itself
  git_branch_hash   TEXT,               -- hash, not the literal branch name
  entrypoint        TEXT,               -- cli | sdk-cli | sdk-typescript
  started_at        INTEGER NOT NULL,   -- unix ms
  ended_at          INTEGER,
  end_reason        TEXT,               -- SessionEnd.reason: clear|resume|logout|prompt_input_exit|other
  total_cost_usd    REAL,               -- from transcript rollup at session end
  total_tool_ms     INTEGER,
  total_lines_added INTEGER,
  total_lines_removed INTEGER
);

-- One row per detected skill-invocation SPAN (see Lead 1 — not one row per attributionSkill record).
CREATE TABLE skill_invocations (
  invocation_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id        TEXT NOT NULL REFERENCES sessions(session_id),
  skill_name        TEXT NOT NULL,
  invoked_by        TEXT NOT NULL,      -- user | claude | other   (PreSkillShellCommand.invoked_by, or inferred)
  anchor_kind       TEXT NOT NULL,      -- skill_tool_use | user_prompt_expansion | pre_skill_shell_command | inferred
  is_subagent       INTEGER NOT NULL DEFAULT 0,
  parent_invocation_id INTEGER REFERENCES skill_invocations(invocation_id),  -- nested skill-in-subagent case
  started_at        INTEGER NOT NULL,
  ended_at          INTEGER,
  outcome           TEXT,               -- success | error | denied | interrupted | abandoned | unknown
  duration_ms       INTEGER,
  cost_usd_delta    REAL,               -- session rollup differenced across span boundary
  tool_call_count   INTEGER DEFAULT 0,
  error_count       INTEGER DEFAULT 0,
  correction_count  INTEGER DEFAULT 0
);
CREATE INDEX idx_invocations_skill ON skill_invocations(skill_name, started_at);
CREATE INDEX idx_invocations_session ON skill_invocations(session_id);

-- One row per tool call observed inside a span (hook-time append; see ingest pipeline stage 1).
CREATE TABLE invocation_tool_calls (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  invocation_id     INTEGER NOT NULL REFERENCES skill_invocations(invocation_id),
  seq               INTEGER NOT NULL,   -- order within the invocation
  tool_name         TEXT NOT NULL,
  is_error          INTEGER NOT NULL DEFAULT 0,
  denial_decision   TEXT,               -- allow | deny | ask | null
  duration_ms       INTEGER
);
CREATE INDEX idx_tool_calls_invocation ON invocation_tool_calls(invocation_id);

-- One row per detected implicit-feedback event (Lead 3), content-free.
CREATE TABLE corrections (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  invocation_id     INTEGER NOT NULL REFERENCES skill_invocations(invocation_id),
  kind              TEXT NOT NULL,      -- user_modified_edit | reprompt | interrupt | retry | rework
  detected_at       INTEGER NOT NULL,
  detection_stage   TEXT NOT NULL       -- hook_time | session_reconciliation
);
CREATE INDEX idx_corrections_invocation ON corrections(invocation_id);

-- Registered skills' name+description, kept in sync with the repo's SKILL.md frontmatter.
-- description text IS stored here: it is public, repo-sourced content, not user content.
CREATE TABLE skill_registry (
  skill_name        TEXT PRIMARY KEY,
  description       TEXT NOT NULL,
  source            TEXT NOT NULL,      -- this repo's own plugin name, or an external plugin id
  registered_at     INTEGER NOT NULL
);
CREATE VIRTUAL TABLE skill_registry_fts USING fts5(
  skill_name UNINDEXED, description, content='skill_registry', content_rowid='rowid'
);
-- keep skill_registry_fts in sync via INSERT/UPDATE/DELETE triggers on skill_registry (standard
-- external-content-table pattern; omitted here for brevity).

-- One row per missed-trigger CANDIDATE from the offline audit (Lead 4) — no prompt text stored.
CREATE TABLE missed_trigger_candidates (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id        TEXT NOT NULL REFERENCES sessions(session_id),
  turn_fingerprint  TEXT NOT NULL,      -- SimHash/MinHash sketch of the prompt, not the prompt
  candidate_skill   TEXT NOT NULL REFERENCES skill_registry(skill_name),
  cosine_score      REAL,
  bm25_score        REAL,
  judge_verdict      TEXT,              -- plausible_miss | not_a_miss | unjudged (budget ran out)
  judge_model        TEXT,
  judged_at          INTEGER
);
CREATE INDEX idx_missed_trigger_skill ON missed_trigger_candidates(candidate_skill, judge_verdict);

-- One row per mined, cross-session-frequent tool-call subsequence not covered by any skill (Lead 5).
CREATE TABLE uncovered_patterns (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern            TEXT NOT NULL,      -- e.g. "Read,Grep,Edit,Bash" — tool-name n-gram, serialized
  support_sessions   INTEGER NOT NULL,   -- distinct sessions the pattern occurred in
  support_occurrences INTEGER NOT NULL,
  prompt_cluster_fingerprint TEXT,       -- MinHash/SimHash sketch of the clustered preceding prompts
  paraphrase         TEXT,               -- optional, budget-capped judge-written summary; never raw text
  first_seen_at      INTEGER NOT NULL,
  last_seen_at       INTEGER NOT NULL,
  status             TEXT NOT NULL DEFAULT 'candidate'  -- candidate | proposed | dismissed
);
CREATE INDEX idx_uncovered_support ON uncovered_patterns(support_sessions DESC);

-- Idempotent ingest checkpoints — one row per transcript file the Store has read (Lead 7/pipeline).
CREATE TABLE transcript_ingest_state (
  transcript_path   TEXT PRIMARY KEY,   -- hashed or truncated per privacy floor if ever exported
  last_uuid         TEXT,               -- last transcript record uuid fully processed
  last_mtime        INTEGER NOT NULL,
  content_hash      TEXT NOT NULL       -- detects compaction/rewrite, not just append
);

-- Materialized daily rollup per skill — what the diagnostic queries below mostly read from.
CREATE TABLE skill_metrics_daily (
  skill_name        TEXT NOT NULL,
  day               TEXT NOT NULL,      -- ISO date
  invocations       INTEGER NOT NULL,
  successes         INTEGER NOT NULL,
  errors            INTEGER NOT NULL,
  denials           INTEGER NOT NULL,
  interrupts        INTEGER NOT NULL,
  corrections       INTEGER NOT NULL,
  median_duration_ms INTEGER,
  total_cost_usd    REAL,
  distinct_sessions INTEGER NOT NULL,
  PRIMARY KEY (skill_name, day)
);
```

Notes on the schema:
- No table stores raw prompt text, file contents, or tool-call arguments. `skill_registry.description` is the one piece of free text stored, and it is the repo's own public skill description, not user content.
- `cwd_hash`/`git_branch_hash` rather than literal paths/branch names: round one flagged host/path names as a potential identity leak via OTel's `host.name`; the same caution applies to a Store file that, while local, the Standard should describe as holding no more identifying material than strictly needed, since the Store's *derived* findings are what eventually reach the public repo.
- `WAL` mode (`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;`) per round one's `bun:sqlite` findings, with explicit `PRAGMA wal_checkpoint(TRUNCATE);` + `fileControl(SQLITE_FCNTL_PERSIST_WAL, 0)` before `close()` for cross-platform WAL sidecar cleanup, and awareness of the still-open, no-repro Windows "database is locked" issue ([oven-sh/bun#16119](https://github.com/oven-sh/bun/issues/16119)) as an accepted residual risk rather than something this design can eliminate.
- Migrations: `bun:sqlite` has no built-in migration story (round one); a `schema_migrations(version INTEGER PRIMARY KEY, applied_at INTEGER)` table plus `PRAGMA user_version` is the minimal addition needed, omitted above only for brevity.

### Ingest pipeline

Four stages, chosen specifically to keep hook-time writes trivial (single-row appends) and push anything that needs a look-ahead window or a judge call to later, batched stages:

1. **Hook-time capture** (synchronous, on the Claude Code critical path — must stay fast). `PostToolUse` (matched on `Skill`, and on every tool name to populate `invocation_tool_calls`), `UserPromptExpansion`, `PreSkillShellCommand`, and `Interrupt` each append exactly one row to the relevant table (`skill_invocations` open/close, `invocation_tool_calls`, `corrections` for interrupt-kind). No joins, no aggregation here — just `INSERT`.
2. **Session-end reconciliation** (triggered by `SessionEnd`, runs once per session, can take longer). Walks the session's transcript once more from `transcript_ingest_state.last_uuid` to EOF, using the checkpoint for idempotency (re-running a crashed reconciliation re-reads only new lines; a `content_hash` mismatch on the transcript file signals compaction/rewrite and forces a conservative full re-read for that file only). This stage: closes any `skill_invocations` spans still open at session end (marking `outcome = 'abandoned'`), computes `cost_usd_delta`/`duration_ms` per span from session-level rollup fields, and detects the look-ahead-dependent signals from Lead 3 (reprompt-without-stop, rework) that hook-time capture can't see yet.
3. **Nightly batch judge pass** (scheduled, not session-triggered; budget-capped per-run like `claude plugin eval --max-cost-usd`). Runs the missed-trigger embedding pass (Lead 4) over the day's prompts (processed and discarded in memory, only the SimHash/cosine result persisted), the PrefixSpan mining pass (Lead 5) over `attributionSkill IS NULL` tool sequences, and any LLM-judge paraphrase calls for patterns newly crossing the support threshold. Explicitly reports "stopped early at budget, N candidates unjudged" rather than silently truncating, per the documented `--max-cost-usd`-is-an-estimate failure mode.
4. **Rollup materialization** (cheap, can run after every session or on its own schedule). Recomputes `skill_metrics_daily` from `skill_invocations`/`invocation_tool_calls`/`corrections` for any day touched since the last run — a plain `GROUP BY`, not an incremental structure, since the per-skill data volume for a single user is small enough that a full day's recompute is cheap.

**Idempotency, concretely.** Every stage keys off `transcript_ingest_state(transcript_path, last_uuid, content_hash)` rather than a byte offset or line count, because transcripts are observed to be rewritten by compaction (round one: "when the conversation is compacted, Claude Code re-attaches the most recent invocation of each skill" implies the transcript's logical content can change shape, not just grow) — a byte-offset checkpoint would silently desync the moment a compaction occurs, while a `(last_uuid, content_hash)` pair detects the rewrite and forces a safe re-read.

### Diagnostic SQL queries

Each with a one-line metric definition.

1. **Per-skill success rate (last 30 days).**
   ```sql
   SELECT skill_name,
          SUM(successes)  * 1.0 / NULLIF(SUM(invocations), 0) AS success_rate,
          SUM(invocations) AS n
     FROM skill_metrics_daily
    WHERE day >= date('now', '-30 days')
    GROUP BY skill_name
    ORDER BY success_rate ASC;
   ```
   *Metric:* `success_rate = successes / invocations` over a trailing window — the headline "is this skill working" number the Improvement Loop should scan first.

2. **Skills with rising correction rate (regression detector).**
   ```sql
   SELECT skill_name,
          AVG(CASE WHEN day >= date('now','-7 days') THEN corrections*1.0/NULLIF(invocations,0) END) AS recent,
          AVG(CASE WHEN day <  date('now','-7 days') THEN corrections*1.0/NULLIF(invocations,0) END) AS prior
     FROM skill_metrics_daily
    WHERE day >= date('now', '-30 days')
    GROUP BY skill_name
   HAVING recent > prior * 1.5 AND recent IS NOT NULL AND prior IS NOT NULL;
   ```
   *Metric:* week-over-prior-three-weeks correction-rate ratio — flags a skill that got *worse* recently, the natural trigger for "propose an Improvement Proposal now," not just "this skill is bad."

3. **Median duration and cost per invocation, by skill.**
   ```sql
   SELECT skill_name,
          AVG(duration_ms) AS mean_duration_ms,
          AVG(cost_usd_delta) AS mean_cost_usd,
          COUNT(*) AS n
     FROM skill_invocations
    WHERE outcome = 'success'
    GROUP BY skill_name
    ORDER BY mean_cost_usd DESC;
   ```
   *Metric:* efficiency per successful invocation — a skill that succeeds but costs 5x its peers is still a candidate for refactoring (maps to grilling ticket #10's "size/atomicity" question — an oversized skill likely shows up here first).

4. **Denial-heavy skills (friction before any model judgment).**
   ```sql
   SELECT itc.tool_name, si.skill_name,
          SUM(CASE WHEN itc.denial_decision = 'deny' THEN 1 ELSE 0 END) * 1.0
            / NULLIF(COUNT(*), 0) AS denial_rate
     FROM invocation_tool_calls itc
     JOIN skill_invocations si ON si.invocation_id = itc.invocation_id
    GROUP BY si.skill_name, itc.tool_name
   HAVING denial_rate > 0.1
    ORDER BY denial_rate DESC;
   ```
   *Metric:* fraction of a skill's own tool calls that get denied — a direct proxy for "this skill's `allowed-tools`/instructions ask for something the user's policy keeps blocking," actionable without any judge model.

5. **Abandonment rate by skill.**
   ```sql
   SELECT skill_name,
          SUM(CASE WHEN outcome IN ('interrupted','abandoned') THEN 1 ELSE 0 END) * 1.0
            / NULLIF(COUNT(*), 0) AS abandonment_rate,
          COUNT(*) AS n
     FROM skill_invocations
    GROUP BY skill_name
   HAVING n >= 5
    ORDER BY abandonment_rate DESC;
   ```
   *Metric:* share of a skill's invocations that end in an open `Interrupt`/`SessionEnd` rather than a closed outcome — the cleanest "the user gave up partway through" number, per Lead 3.

6. **Retry-after-failure rate (did fixing nothing just made the user try again).**
   ```sql
   SELECT a.skill_name,
          COUNT(*) AS retry_after_failure
     FROM skill_invocations a
     JOIN skill_invocations b
       ON b.skill_name = a.skill_name
      AND b.session_id = a.session_id
      AND b.started_at > a.started_at
      AND b.started_at < a.started_at + 5*60*1000   -- within 5 minutes
    WHERE a.outcome IN ('error','denied')
    GROUP BY a.skill_name
    ORDER BY retry_after_failure DESC;
   ```
   *Metric:* count of same-skill, same-session re-invocations within 5 minutes of a failed one — distinguishes "failed and the user gave up" (query 5) from "failed and the user just tried again," which argues for a different fix (better error messages / retry logic inside the skill) than a plain success-rate drop would suggest.

7. **Missed-trigger hotspots (candidates worth a human look).**
   ```sql
   SELECT candidate_skill,
          COUNT(*) AS plausible_misses,
          AVG(cosine_score) AS avg_cosine
     FROM missed_trigger_candidates
    WHERE judge_verdict = 'plausible_miss'
    GROUP BY candidate_skill
    ORDER BY plausible_misses DESC
    LIMIT 20;
   ```
   *Metric:* count of judge-confirmed plausible misses per skill — feeds directly into a "rewrite this skill's description" Improvement Proposal, distinct from "this skill performs badly once invoked" (queries 1-6).

8. **Top uncovered-workflow candidates for Skill Suggestions.**
   ```sql
   SELECT pattern, support_sessions, support_occurrences, paraphrase
     FROM uncovered_patterns
    WHERE status = 'candidate'
    ORDER BY support_sessions DESC, support_occurrences DESC
    LIMIT 20;
   ```
   *Metric:* cross-session support count for a mined, not-yet-served tool-call pattern — the ranking signal for the Skill Suggestion idea-inbox called for in Issue #1's "Not yet specified" list.

9. **Judge-pass completeness (don't let an incomplete batch read as "clean").**
   ```sql
   SELECT date(judged_at, 'unixepoch') AS day,
          SUM(CASE WHEN judge_verdict = 'unjudged' THEN 1 ELSE 0 END) AS unjudged,
          COUNT(*) AS total
     FROM missed_trigger_candidates
    GROUP BY day
   HAVING unjudged > 0
    ORDER BY day DESC;
   ```
   *Metric:* count of candidates left `unjudged` per day because a budget cap was hit mid-run — directly operationalizes the documented `--max-cost-usd`-is-an-estimate-not-a-hard-cap failure mode (Lead 4) as a query the Harness should run before trusting any "no misses found" result.

10. **Cost attribution across the whole collection (budget accounting for the Harness itself).**
    ```sql
    SELECT skill_name, SUM(total_cost_usd) AS skill_cost, SUM(invocations) AS n
      FROM skill_metrics_daily
     WHERE day >= date('now', '-30 days')
     GROUP BY skill_name
     ORDER BY skill_cost DESC;
    ```
    *Metric:* trailing 30-day spend per skill — the number an Improvement Proposal's cost/benefit section should cite, and the one that would catch a skill that's cheap-but-frequent vs. rare-but-expensive needing very different responses.

## Value/cost rating per idea

| Idea | Value | Cost | Reason |
|---|---|---|---|
| Span-based `attributionSkill` join (vs. naive per-record count) | High | Low | Fixes a ~15x measurement error (this session's sample) for free; pure logic, no new capture |
| Hook-time single-row capture (stage 1 of ingest) | High | Low | All signals already exist in hook payloads; only risk is keeping writes trivial to avoid critical-path latency |
| Session-end reconciliation (stage 2) | Med-High | Low | Needed to catch look-ahead-only signals (rework, reprompt) that hook-time capture structurally can't see |
| Outcome-signal table (Lead 3) | High | Low | Directly validated by Phoenix's/Langfuse's own production taxonomies; all fields already captured |
| Missed-trigger embedding+BM25 first pass | Med | Low | Free (local model, no API spend); calibration effort is real but one-time per collection |
| Missed-trigger LLM-judge second pass | Med | Med | Real, recurring API spend; reuses an already-decided Evals budget pattern rather than inventing one |
| PrefixSpan uncovered-workflow mining | High | Low-Med | Directly answers an explicitly open map question (Skill Suggestion pipeline); mining itself is free, only the optional paraphrase step costs money |
| MinHash/SimHash prompt fingerprinting for clustering | Med-High | Low | Lets clustering happen without ever persisting prompt text; well-understood technique, but must be described as content-minimization, not a privacy guarantee, in the Standard |
| `gen_ai.*`-aligned column naming | Low-Med | ~Zero | Pure naming discipline now, optionality later (OTel export path stays reconcilable); costs nothing to do at design time |
| FTS5 over skill descriptions | Med | Low | Cheap, improves missed-trigger recall for the same judge budget; FTS5 availability in `bun:sqlite` is unconfirmed-by-docs and needs a smoke test first (round one's open risk) |

## Which grilling tickets this affects

- **#9 (anatomy + frontmatter):** missed-trigger detection (Lead 4) is a direct, measurable test of whether a skill's `description` field is doing its job — a candidate grilling question is whether the Standard should require a minimum judged recall rate before a skill merges, not just a style check.
- **#10 (size + atomicity + reuse):** query 3 (cost/duration per invocation) and query 6 (retry-after-failure) are concrete instruments for "is this skill too big to succeed reliably" — grilling should decide whether a cost/duration outlier triggers an automatic split proposal or just a flag for human review.
- **#11 (naming + taxonomy):** uncovered-workflow mining (Lead 5) and missed-trigger hotspots (query 7) both produce candidates that need a taxonomy slot decided before they can become a real skill — grilling should decide whether Skill Suggestions get auto-classified against the existing taxonomy or always land in a flat inbox for human sorting.
- **#12 (language + style):** the missed-trigger judge (Lead 4) is, in effect, a continuous, measured test of description language quality — grilling should decide whether its findings feed back into the dense-controlled-language rules from round one (issue #6) as a new enforceable check, not just a diagnostic.
- **#13 (harness architecture):** the ingest pipeline's four stages (Lead design sketch) are a direct proposal for where hook-time logic ends and batch logic begins, and the budget-cap pattern borrowed from `claude plugin eval` is a concrete precedent for how Evals-style spend controls should extend to non-Eval judge passes (missed-trigger, Skill Suggestion paraphrasing) — grilling should decide whether these share one global budget or separate ones.
- **#14 (Store schema + capture):** the entire schema and ingest design sketch above is written as a direct proposal for this ticket — grilling should pressure-test the span-boundary logic (Lead 1), the idempotency keying (`transcript_path` + `last_uuid` + `content_hash` vs. alternatives), and whether `skill_registry.description` being stored verbatim (as opposed to hashed, since it's public content) is the right call.

## Open questions

- Is the ~15x `attributionSkill`-span-vs-record ratio observed in one sample this session representative, or an artifact of this particular long, skill-heavy research task? The span-closing rule in Lead 1 needs validating against more varied sessions (short, single-skill sessions especially) before the Store trusts it as the canonical join key.
- What cosine-similarity threshold for missed-trigger candidates actually balances precision/recall for *this* collection's skill descriptions specifically — the ~0.7 figure found in general RAG literature is a starting point, not a validated number for this use case.
- Should the nightly batch judge pass (missed-trigger + Skill Suggestion paraphrasing) share a budget pool with CI Evals, or get its own cap — and if shared, how does the Harness avoid a user's local diagnostic pass silently starving a CI run's budget or vice versa?
- Is FTS5 actually compiled into the `bun:sqlite` build on all three target OSes? Round one flagged this as unconfirmed by official docs; this design's query 7/BM25-hybrid missed-trigger pass depends on it, so it should be the first thing smoke-tested once a Harness prototype exists.
- Does `invoked_by: "other"` (subagent-preloaded skill, per `PreSkillShellCommand`) need its own outcome-attribution rules distinct from `"user"`/`"claude"`, given that a subagent's "decision" to preload a skill isn't really a trigger event in the same sense — or should `"other"` invocations be excluded from missed-trigger scoring entirely since there was no description-matching decision to have missed?
- How should the Store reconcile a skill invocation that spans a session boundary (e.g. `/resume`) — does `isSidechain`/session-resume metadata give a clean way to stitch two `sessions` rows into one invocation's view, or does every resume need to be treated as a hard span boundary even when it probably isn't one semantically?

## Sources

- Issue #7 findings — `research/telemetry-signals` branch, `docs/research/telemetry-signals.md` (transcript schema, hook events, OTel channels, privacy mitigations)
- Issue #8 findings — `research/bun-runtime` branch, `docs/research/bun-runtime.md` (`bun:sqlite` WAL/platform notes, `bun test`/CI, `bin/` distribution constraint)
- Hooks reference — https://docs.claude.com/en/docs/claude-code/hooks
- Monitoring (OpenTelemetry) — https://docs.claude.com/en/docs/claude-code/monitoring-usage
- Local transcript schema — observed directly from a real session transcript at `~/.claude/projects/<project>/<session>.jsonl` on this machine during this research pass (field names and record counts only; no content reproduced; all example values above are synthetic)
- Test plugins with evals (Claude Code docs) — https://code.claude.com/docs/en/plugin-evals
- Claude Code plugin eval: gate skills on delta before you merge — https://dev.to/davekurian/claude-code-plugin-eval-gate-skills-on-delta-before-you-merge-5bh6
- Langfuse — scores, feedback, quality signals — https://woliveiras.com/books/observability-for-ai-agents/chapters/langfuse-scores-feedback-quality-signals/ ; https://langfuse.com/guides/user-feedback-loop ; https://langfuse.com/resources/engineering/user-feedback-to-evaluation-datasets
- Arize — "What Is An Agent Feedback Loop" (UserFrictionEvaluator, implicit-signal taxonomy) — https://arize.com/glossary/agent-feedback-loop/
- Arize — how OpenAI turns user feedback into product improvements — https://arize.com/blog/how-openai-turns-user-feedback-into-product-improvements/
- Arize Phoenix — user-feedback loops — https://theneuralbase.com/arize-phoenix/learn/advanced/user-feedback-loops/
- OpenTelemetry GenAI semantic conventions explained — https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained ; https://openobserve.ai/blog/opentelemetry-genai-semantic-conventions/
- OpenLLMetry agent-conventions issue — https://github.com/traceloop/openllmetry/issues/3460
- PrefixSpan — original pattern-growth algorithm — https://www.eecs.yorku.ca/course_archive/2017-18/F/6412/supreading/spg.pdf
- Sequential pattern mining for workflow extraction from logs (patent) — https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9262714
- Act While Thinking: Accelerating LLM Agents via Pattern-Aware Speculative Tool Execution (PrefixSpan over tool-call sequences) — https://arxiv.org/html/2603.18897v1
- AgentOS: From Application Silos to a Natural Language-Driven Data Ecosystem (sequential pattern mining over UI/system logs) — https://arxiv.org/pdf/2603.08938
- Intent discovery glossary — https://blog.leena.ai/glossary/intent-discovery/
- NILC: Discovering New Intents with LLM-assisted Clustering — https://arxiv.org/pdf/2511.05913
- Claude Code skill-selection mechanism (description-matching by the model, no embeddings in the live path; context budget/compaction behavior) — https://leehanchung.github.io/blogs/2025/10/26/claude-skills-deep-dive/ ; https://tao-hpu.medium.com/i-took-apart-the-folders-claude-ships-with-here-is-how-agent-skills-actually-work-18a1a6798d13 ; https://claudefa.st/blog/guide/mechanics/claude-skills-guide
- Cosine similarity / RAG retrieval threshold calibration, hybrid lexical+vector retrieval — https://futureagi.com/glossary/cosine-similarity/ ; https://flaviocopes.com/rag-basics/#tool-embeddings-cost
- MinHash/SimHash for near-duplicate clustering without storing raw content — https://github.com/Ayubjon/minhash-dedupe ; https://apify.com/freecamp008/near-duplicate-finder
- LSH does not guarantee privacy (attacks on FLoC/MinHash) — https://arxiv.org/pdf/2302.13635
- SQLite FTS5 — virtual tables, BM25, external-content-table pattern — https://coddy.tech/docs/sqlite/full-text-search ; https://mako.ai/guides/sqlite/full-text-search
