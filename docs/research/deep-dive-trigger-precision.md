# Deep dive: skill descriptions as a routing problem

Second-round deep dive for issue [#15](https://github.com/isakhauge/skills/issues/15), part of map [#1](https://github.com/isakhauge/skills/issues/1). Lead: trigger precision — how `description` text decides which Skill a request reaches, and how that degrades as the collection grows. Inputs: `research/authoring-guidance`, `research/dense-language`, `research/skill-evals`, `research/agent-skills-format` (first round). Branch: `research/deep-dive-trigger-precision`.

Terms follow the map's Notes (GLOSSARY.md does not exist yet, confirmed again this round): Skill Standard, Harness (Linter + Evals + Store), Linter (deterministic), Eval (model-run, budget-capped), Store (per-user SQLite, never committed), Improvement Loop, Improvement Proposal.

## Summary

- Claude Code's skill listing is a flat, budget-capped, popularity-biased index, not a neutral directory: every skill name always appears, but descriptions are truncated at 1,536 chars each and then dropped entirely for the *least-invoked* skills first once the listing exceeds ~1% of the model's context window — confirmed directly from the current `code.claude.com/docs/en/skills` page. Nothing in that page documents listing *order*; this is an open question, not a confirmed mechanism.
- Skill-creator's own worked example tells authors to make descriptions "pushy" to fight undertriggering, while Anthropic's current prompt-engineering guidance says newer models (Opus 4.5/4.6+) are *more* responsive to the system prompt and that the same aggressive wording now causes *overtriggering* — a first-party, unresolved contradiction already flagged in round one (`research/authoring-guidance`), not yet tested against this collection's own skills.
- No first-party or academic source measures **collection-wide** trigger precision/recall (a confusion matrix across sibling skills). Every existing tool (skill-creator's loop, `claude plugin eval`) evaluates one skill in isolation, toggled on/off against a no-skill baseline — it cannot see a skill stealing another skill's traffic.
- Automated description optimisation is a real, working pattern today: skill-creator ships a 60/40 train/test split (seed 42), 3 runs/query, a 0.5 trigger-rate threshold, and picks the best candidate **by test score, not train score** specifically to fight overfitting (`research/skill-evals`). The academic lineage behind this (OPRO, GEPA/DSPy) is more powerful than skill-creator's simple loop but was not built for the multi-skill collision problem either.
- Description-collision detection exists as a nascent idea in the public MCP-tooling ecosystem (`mcpward` issue #22, `mcp-tef`, `mcp-lint`) but every naive cosine-similarity approach found has a documented failure mode: shared domain vocabulary inflates similarity scores for genuinely distinct tools, while the one opposing verb that actually disambiguates two tools (`read_file`/`write_file`) barely moves the score.
- Tool-retrieval literature (RAG-MCP, a 2026 MDPI "Too Many Tools" paper, and others) gives real, measured numbers for scale-driven degradation: RAG-MCP triples tool-selection accuracy (43.13% vs. 13.62% baseline) by retrieving before prompting; the MDPI paper measures recall falling from 1.000 to 0.597 as *semantically close* distractor tools rise from 0 to 50 — the exact failure mode ("sibling skill" confusion) this lead is about, measured directly, just not yet for Agent Skills.
- A widely repeated "10-20 tools safe, 40-50 unreliable" threshold traces to an unverified industry blog claim, not to the MDPI paper or any paper found in this pass — flagged explicitly as unverified, see Open questions.
- Claude Code's existing truncation mechanism (drop the least-invoked skill's description first) is itself a de facto, undocumented popularity-based retrieval filter — the collection does not need to invent a retrieval layer from scratch; it needs to make this existing lossy mechanism observable and testable rather than silent.
- Concrete, buildable design surface for the Standard: a description grammar (what/when/not-for clauses), a collection-wide trigger-eval harness (confusion matrix, not per-skill pass/fail), a deterministic collision Linter rule (embedding + schema/verb gating, not raw cosine), and an optimisation loop that treats "own trigger rate" and "collection-wide collision count" as a two-objective problem, emitting Improvement Proposals for a human to merge.

## Lead deep dives

### 1. How Claude Code actually presents skill metadata to the model

**Mechanism.** Confirmed directly from `code.claude.com/docs/en/skills` (primary source, fetched this round, both the main body and the "Skill descriptions are cut short" section specifically):

- At every turn, Claude Code loads one listing containing **every installed skill's name**, plus as much of each skill's `description` (+ `when_to_use`, which is appended to `description` in the listing) as fits a character budget.
- The budget is **1% of the model's context window by default**, configurable via the `skillListingBudgetFraction` setting (e.g. `0.02` = 2%) or a fixed-character override, `SLASH_COMMAND_TOOL_CHAR_BUDGET`.
- Each entry is separately capped at **1,536 characters** (`description` + `when_to_use` combined), configurable via `skillListingMaxDescChars`. This is a *different* number from the open standard's 1,024-char `description` field limit (`research/agent-skills-format`) — one governs storage, the other governs what the listing actually shows.
- **Overflow behaviour is popularity-biased, not arbitrary or alphabetical**: "When the listing overflows, Claude Code drops descriptions starting with the skills you invoke least, so the skills you use most keep their full text." Names are never dropped — only descriptions — so an overflowed skill still shows up by name (useless for model-invocation, since the model has nothing to match against) but stays visible in the `/` menu for a human.
- A historical bug is explicitly documented and fixed: before v2.1.196, the `/context` "Skills" row counted the *full, untruncated* text of every description, so it could report a value "several times larger than the configured budget" — i.e. even the tooling for observing this mechanism was unreliable until recently.
- **Author-side mitigations documented**: "put the key use case first" (front-load before the per-entry cap bites), set low-priority skills to `"name-only"` in `skillOverrides` to free budget for others, or raise the budget outright.
- **What is not documented anywhere in this pass**: listing *order*. Neither the primary docs page nor any first-round research doc states whether skills are listed alphabetically, by install order, by plugin, or by recent-use recency. This matters for the routing-precision question because order plausibly affects a model's effective attention over a long, budget-truncated list (a generic "lost in the middle" risk), but no source confirms or denies it — flagged as an open question, not assumed.
- **Other agents diverge on budget mechanics** (`research/agent-skills-format`): OpenAI Codex uses a listing budget of 2% of context window or 8,000 chars (unknown window size), configurable up to 10,000 tokens via `skills.max_context_tokens`, and on overflow shortens descriptions *before* omitting skills entirely (closer to a graceful-degradation ladder than Claude Code's binary keep-full/drop-entirely-per-skill behaviour). This is a second, independently-engineered answer to the same budget problem worth comparing against when the Standard decides whether to standardise listing behaviour at all (the open spec currently says nothing about it — this is 100% Claude-Code-only mechanism, per `research/agent-skills-format`'s portability-boundary finding).

**Evidence.** Primary-sourced directly from the current docs page (not secondary synthesis) for every claim above except listing order. `research/agent-skills-format`'s multi-agent comparison table (Claude Code vs. Codex vs. Cursor) is corroborating, independently-researched evidence that the "budget + truncation + drop-least-used" shape, not the specific numbers, recurs across at least two unrelated implementations — a sign this is a structural property of the problem (finite context, many skills), not an implementation quirk this Standard should design around once, not react to per-vendor.

**Cost.** Reading this mechanism costs nothing to adopt (it's given); the cost is in building anything that *measures* it for this collection: a Linter check that estimates whether a skill's description will realistically survive truncation given current collection size is cheap (string length arithmetic, no model call). A live measurement of real truncation (which skills are actually getting dropped, for which users) requires Store-side capture of the session's own `/context` Skills-row size or `/skill-doctor` output — a telemetry-signals question (issue #7), not this lead's to solve, but directly consumed by the optimisation loop sketch below.

**Risks.** Two: (1) building Standard rules against undocumented behaviour (listing order) that could change without notice — the Standard should state explicitly which parts of this mechanism it relies on and mark the rest "implementation detail, not relied upon." (2) The popularity-biased truncation means a *brand-new, correct* skill in a large collection is structurally disadvantaged at the exact moment it most needs its description intact (nobody has invoked it yet, so it's first in line to lose its description) — this is a cold-start problem the Standard's eval/rollout process should account for (e.g. a new skill should get a probation period or an explicit alias/boost, not just hope).

**Fit with map Notes.** Directly actionable for the Harness: the Linter can enforce the hard limits (1,536/1,024 char caps, front-loaded key use case) deterministically today. The Eval layer is the only place that can measure the *dynamic* consequence (truncation + popularity bias) because it depends on usage history, which lives in the Store.

### 2. "Pushy" descriptions vs. overtriggering — the live conflict

**Mechanism.** Already identified in round one (`research/authoring-guidance`, Disagreement 3) and corroborated independently by `research/dense-language`'s broader finding on emphasis words:

- `skill-creator`'s own worked example instructs authors to make descriptions "a little bit 'pushy'" to counter Claude's tendency to "undertrigger" skills — its before/after example explicitly adds "even if they don't explicitly ask for a 'dashboard'" to a description.
- Anthropic's current prompting documentation states the **opposite direction** for current models: "Claude Opus 4.5 and Claude Opus 4.6 are more responsive to the system prompt than previous models. If your prompts were designed to reduce undertriggering on tools or skills, these models might now overtrigger. The fix is to soften any aggressive language" — replacing "CRITICAL: You MUST use this tool when..." with "Use this tool when...".
- `research/dense-language` generalises this beyond tool-definitions specifically into descriptions: it treats "emphasis words as a live compatibility risk, not a style preference," and recommends an **Eval**, not a Linter rule, because "the correct answer changes across model generations" — a static style guide cannot settle this once.

**Evidence.** This is first-party guidance stated as product/behavioural observation, not a benchmark table — Anthropic names the mechanism (responsiveness to system prompt increased) and the fix (soften wording) but publishes no accuracy numbers for the before/after. No academic paper measuring "pushy skill descriptions overtrigger on current models" was found in this round either (the tool-retrieval literature below measures tool *count* effects, not description *tone* effects, as a separate axis). This remains the single clearest gap between "things we're told" and "things anyone measured," for this specific lead.

**Cost.** Cheap to test directly: this is exactly skill-creator's own trigger-eval machinery, rerun with two description variants (plain vs. pushy) per skill, 3 runs each, against the should-trigger/near-miss prompt set it already generates. A handful of dollars per skill at Haiku-class pricing (`research/skill-evals`' cost table: a 6-run case with judge calls costs $0.41 at list price; a trigger-only pass with no `llm`/`baseline` grader, just `tool_used`, is cheaper still since it skips judge calls entirely).
**Risk.** The test only generalises to *this collection's* skills, on *current* models, at *this* collection size — exactly the reason `research/dense-language` puts it in Eval, not Linter: it must be re-run as models change, not fixed once in a style guide.

**Fit.** Directly actionable as the collection's first Eval suite: a two-arm (plain vs. pushy wording) trigger-rate comparison, reusing skill-creator's generator, run collection-wide (see sketch B) rather than per-skill, since the overtriggering failure mode this guidance warns about is specifically a skill firing on requests meant for something else — which only a multi-skill test can see.

### 3. Measuring trigger precision/recall across the whole collection

**Mechanism — the gap.** Every eval mechanism found in round one is single-skill: `claude plugin eval`'s `tool_used: Skill` grader checks whether *one named skill* fired at least once; it is explicitly excluded from the with/without delta precisely because "it can structurally never pass in the no-plugin baseline arm" (`research/skill-evals`). Skill-creator's loop spawns a with-skill/without-skill pair for *one skill under test*; its near-miss prompts are chosen to be "tricky" for that one skill, not drawn from sibling skills in the same collection. Neither tool can report "skill A fired when skill B should have" because neither ever has both A and B loaded as live candidates while scoring a shared prompt set.

**Evidence this is the real failure mode, from a different domain.** The tool-retrieval literature measures exactly this shape of error, just for API/MCP tools rather than Skills:
- RAG-MCP (arXiv:2505.03275, confirmed by direct fetch): baseline tool-selection accuracy 13.62%, RAG-MCP 43.13% — more than tripled by retrieving the right candidate set before the model chooses, with prompt tokens cut over 50%. Tool/catalog counts for this specific headline figure weren't stated in the fetched abstract.
- "Too Many Tools, Too Much Confusion? Navigating Agentic Tool Selection at Scale" (MDPI *Algorithms* 19(6):447, DOI 10.3390/a19060447, confirmed by direct fetch): under **semantically close** distractor noise (the closest analogue to sibling skills with overlapping descriptions), RAG-only retrieval recall falls from 1.000 (no noise) to 0.857 at 10 injected close distractors, 0.632 at 30, 0.597 at 50; LLM-based selection under the same close-noise condition falls from 0.635 to 0.407 (10) and 0.323 (50). Under *random* (not semantically close) noise, recall barely moves (≥0.890 even at 50 distractors with K=10 retrieval) — i.e. **the damage is specifically from near-duplicate-sounding items, not raw count**, which is the collision-detection problem (deep dive 4), not a pure scale problem.
- Scale-only degradation is separately reported (not independently re-fetched this round, flagged as secondary-only): a "Scalable LLM Agent Tool Access in the Cloud" study reportedly found naive (no-retrieval) selection accuracy on ToolBench falling from 92.4% at N=15 tools to 78.2% at N=640, with retrieval-based methods holding closer to ~70-82% even at N=3,616; a HumanMCP benchmark reportedly found Gemini 2.0 Flash's accuracy falling from 87.4% at 500 tools to 65% at 2,000 — both via WebSearch synthesis only, PDF text extraction failed for HumanMCP in this pass, not independently verified against the papers' own tables. Treat these two as directionally consistent, numerically unconfirmed.
- The oft-repeated "10-20 tools is a safe zone, 40-50 is where production workflows become unreliable" claim traces to an unspecified "industry analysis" in secondary blog summaries, not to the MDPI paper (which explicitly declines to state a safe threshold — its own "10/20/30/40/50" numbers are injected-distractor counts in a controlled stress test, not catalog-size thresholds) or to any other primary source found. **This claim should not enter the Skill Standard without a direct primary citation.**

**Design sketch — collection-wide trigger eval.** See Design sketches, B, below.

**Cost.** Scales roughly with (number of skills) × (should-trigger + near-miss prompts per skill) × 3 runs, same unit economics as `research/skill-evals`' per-skill numbers, but the *near-miss* set should be shared/pooled across sibling clusters rather than generated independently per skill (a near-miss prompt for skill A that's really a should-trigger prompt for sibling skill B is reusable, not wasted) — this pooling is itself a cost-saving idea not present in skill-creator's single-skill design.

**Risks.** Combinatorial: a naive all-pairs collection-wide eval is O(n²) in collision checks at 50-200 skills. The design sketch below addresses this by prioritising pairs the collision Linter already flagged, rather than testing every pair every time.

**Fit.** This is the harness-architecture-defining idea for this lead (ticket #13): Evals in this collection cannot be "one skill's eval suite," plural, run independently — they need a shared, collection-level prompt pool and a single eval run that scores all of them against the live listing at once, because the thing under test (which skill the listing routes a prompt to) is a property of the whole listing, not of one skill's files.

### 4. Description-collision detection as a Linter rule

**Mechanism — public prior art, still nascent.** No first-party Anthropic tool for this was found. Independent, small, recent (2026) community tools converge on the same idea from the MCP side:
- `mcp-tef` (Stacklok): computes an embedding similarity matrix across a server's tool descriptions, flags high-similarity pairs (example given: 0.87) as confusable.
- `mcpward` issue #22 (GitHub): proposes "a black-box lint that flags pairs of tools whose descriptions are semantically close (embedding similarity over a threshold) but whose input schemas diverge" — motivated by exactly the failure this lead cares about (two near-identical descriptions, one accepting a payload shape the other rejects). No threshold value, embedding model, or algorithm is specified in the issue text itself (fetched directly — the design is a one-paragraph proposal, not an implementation).
- `mcp-lint` v0.2: targets near-duplicate *names* (Levenshtein distance ≤2 edits on names ≥4 chars) combined with overlapping input shape or near-identical description, explicitly framing a near-duplicate *name* collision as "the nastier failure mode" because it makes an agent "confidently call the wrong tool" rather than hesitate.

**Evidence this needs more than raw cosine similarity.** Two independent, concrete findings this round, from a blog post and a peer-reviewed paper, agree on the same failure mode from different angles:
- A dev.to critique (fetched directly) ran TF-IDF cosine similarity over a real filesystem MCP server's 14 tools (91 pairs): at a 0.85 threshold, it flagged **zero** pairs, because shared domain vocabulary ("path," "file," "directory") dominates the vector for every pair regardless of true confusability, while the one distinguishing verb (`read`/`write`) is a small fraction of the token mass. The author's fix: gate on **schema substitutability first** (do the tools' required parameters overlap enough that one could structurally stand in for the other?), discard non-substitutable pairs outright, then score only the survivors on name-edit-distance + domain-token-stripped description similarity + a hard veto on opposing verb pairs (read/write, create/delete, encrypt/decrypt). On the 14-tool server this correctly isolated 4 genuinely confusable pairs (e.g. `read_file`/`read_text_file`) scoring 0.42-0.48, cleanly separated from 28 non-flagged pairs scoring 0.00-0.32.
- The MDPI "Too Many Tools" paper (fetched directly) independently uses cosine-similarity thresholds (0.70, 0.85, 0.90) as its own collision metric and reports that its description-augmentation technique (LLM-expanded summaries + synthetic questions) *reduced* high-similarity (≥0.90) collisions by 41.9% (117 pairs → 68 pairs) as a side effect of a retrieval-recall intervention — i.e. richer, more specific descriptions measurably reduce raw embedding collisions, which is independent, numeric support for "write more specific, disambiguating descriptions" as a collision countermeasure, not just a style preference.

**Design sketch** — see Design sketches, C, below.

**Cost.** If built on a small, local, non-generative sentence-embedding model (not an LLM call), this is genuinely cheap and deterministic — same input text always yields the same vector, no sampling variance, no per-run API cost — which is what makes it eligible for the **Linter** (deterministic) rather than the Eval (model-run) tier the map's Harness distinguishes. This is a real design decision the Standard has to make explicitly (see Open questions): embeddings from a fixed local encoder are Linter-eligible; embeddings or disambiguation judgments produced by calling an LLM are not.

**Risks.** The MDPI paper's own thresholds (0.70/0.85/0.90) and the dev.to critique's calibrated range (flagged 0.42-0.48 after gating, not after raw cosine) are two different numbers for two different pipelines — this collection cannot borrow either threshold un-recalibrated; it needs its own small calibration pass against a handful of hand-labelled confusable/non-confusable pairs before fixing a number in the Linter. Also: a Linter rule that only fires on *existing* sibling pairs does nothing for a *new* skill being authored right now, unless collision-checking runs at author-time (pre-merge) against the whole live collection, not just at some periodic batch job.

**Fit.** Directly a Linter-tier rule (ticket #13, harness architecture) and a naming/taxonomy problem (ticket #11) — a flagged collision is frequently a taxonomy gap (two skills that should be one, or one skill that should be split along the disambiguating verb), which is the Skill Suggestion pipeline's territory (map's "not yet specified" list), not just a wording fix.

### 5. Automated description optimisation (skill-creator's loop, and OPRO/GEPA/DSPy)

**Mechanism, skill-creator (already found in round one, `research/skill-evals`, restated here for the optimisation-loop angle specifically).** Generates 20 queries (8-10 should-trigger, 8-10 should-not-trigger near-misses, explicitly warned against *easy* negatives), splits 60/40 train/test stratified by `should_trigger` with a fixed seed (42), scores each query at 3 runs/query against a 0.5 trigger-rate threshold, iterates up to 5 times with a model rewriting the description from train-split failures each round, and **picks the final candidate by test-split score, not train-split score** — test scores are explicitly stripped from the history object shown to the rewriting model, specifically to prevent the optimiser overfitting its own rewrites to the handful of eval queries it can see.

**Mechanism, the wider optimisation literature this pattern sits inside:**
- **OPRO** ("Large Language Models as Optimizers," Yang et al. 2023, arXiv:2309.03409, Google DeepMind): a general loop where an LLM is shown previously tried solutions with their scores, in a running "meta-prompt," and asked to propose better ones; applied to prompt optimisation it reports gains of up to 8% on GSM8K and up to 50% on BBH over human-written prompts. This is the same shape as skill-creator's loop (propose → score → feed scored history back) but generic (no train/test split, no skill-specific trigger metric) and with academically measured gains on a different objective (task accuracy, not trigger rate).
- **GEPA** ("Reflective Prompt Evolution Can Outperform Reinforcement Learning," arXiv:2507.19457, 2025, DSPy-affiliated authors): goes further than OPRO by having the optimiser *reflect in natural language* on *why* a trajectory failed before proposing an edit (not just "try something different given the score"), and keeps a **Pareto frontier of non-dominated candidates** rather than one running-best, explicitly to combine complementary lessons from different attempts. Reports outperforming GRPO (a reinforcement-learning baseline) by 10% on average, up to 20%, using up to 35x fewer rollouts, and beating DSPy's own MIPROv2 optimiser by over 10% on at least one task (AIME-2025, +12%).
- **DSPy / MIPROv2**: the instruction-optimisation predecessor GEPA benchmarks against; relevant here mainly as the thing GEPA beats, establishing that "reflect in natural language, keep a Pareto set" currently outperforms "search/mutate instructions against a scalar score" for this class of problem.

**Why this matters beyond "skill-creator already does this."** Skill-creator's loop optimises a single scalar (one skill's own trigger rate) against a single held-out test split. None of OPRO, GEPA, or skill-creator was built with a **second objective**: whether the rewritten description now collides with a *different* skill it didn't collide with before. This is exactly the kind of two-objective (own-trigger-rate vs. collection-wide-collision-count) problem GEPA's Pareto-frontier mechanism is built for — keeping several non-dominated candidates rather than collapsing to one "best" — but nobody has wired GEPA/OPRO-style optimisation to a *collection-level* regression guard. That wiring is a genuine, currently-absent idea for this Standard, not a reuse of existing work.

**Overfitting risks, concretely:**
1. Train/test splitting (skill-creator's current defense) only protects against overfitting to *which* queries are in the eval set — it does **not** protect against overfitting to the *query generator's own style*. If the same model (or a model from the same family) both writes the eval prompts and proposes description rewrites, both share whatever phrasing habits that model family has, and a rewrite can look validated while still failing on real users' idiosyncratic phrasing the generator never produced. Mitigation: source some should-trigger/near-miss prompts from the Store's real session transcripts (per the map's telemetry-signals decision, issue #7: transcripts already carry `attributionSkill`), not only from synthetic generation; and where budget allows, use a different model to generate eval prompts than the one being optimised against.
2. Optimising each skill's description independently, one at a time, can *locally* improve a skill's own trigger rate while *raising* collection-wide collision — narrowing a description to disambiguate it from one sibling can accidentally narrow it straight into a different sibling's territory. No source found (skill-creator, OPRO, or GEPA) builds in a check against this, because none of them is scored against a shared, multi-skill listing. Mitigation: re-run the collision Linter (deep dive 4) against the whole collection as a gate before any description edit is proposed, not just before it's merged.
3. GEPA's own Pareto-frontier idea is itself a partial answer to risk 2, once "collision count" is added as the second axis the frontier is computed over — but this is speculative extrapolation on our part, not a claim GEPA's authors make; flagged as speculation.

**Cost.** Bounded by the same unit economics as deep dive 3 (per-query runs at Haiku-class pricing), times up to 5 iterations (skill-creator's default `max_iterations`) per skill under revision — cheap in isolation, but this is where a budget cap genuinely matters (map's Harness note: "Evals… budget-capped"), since an unbounded number of skills could each trigger their own 5-iteration loop simultaneously.

**Fit.** This is the mechanism underneath the Improvement Loop (map's "not yet specified" list) for the specific case of a weak trigger rate or a Linter-flagged collision — it's the thing that turns a Store signal or a collision-Linter finding into a concrete, scored, two-version-comparable Improvement Proposal (ticket #13, #14).

### 6. Description length vs. routing accuracy

**What's actually measured.** Nothing found this round directly measures "longer description → better/worse trigger accuracy" as a controlled variable, for Skills or for MCP tools. What exists is adjacent and indirect:
- Claude Code's own hard caps (1,536-char listing entry, 1,024-char open-standard field) are engineering constraints on context cost, not evidence about accuracy — the docs frame "put the key use case first" as a mitigation for truncation, not a claim about an optimal length.
- The MDPI paper's description-*augmentation* result (Recall@10 rising from 0.288 to 0.403 when descriptions are LLM-expanded with synthetic questions, and high-similarity collisions falling 41.9% at the same time) is the closest indirect evidence that *richer* (longer, more specific) descriptions measurably help retrieval — but this conflates "longer" with "more specific/disambiguating," which `research/authoring-guidance`'s "context pointer" framing (mattpocock's `writing-for-agents`) explicitly treats as two different levers: wording precision, not raw length, is what should matter for a pointer that's read once to decide a branch.
- `research/dense-language`'s LLMLingua finding (compression tolerance is task-type-dependent, degrading faster on reasoning-heavy content than on simple/sequential content) is about compressing existing text, not about optimal from-scratch length, and was about general instruction-following accuracy, not skill-triggering specifically — cited here only as a reason not to assume one universal "ideal length" number transfers across skill types either.
- No study found varies description length as a controlled independent variable while holding specificity constant (e.g. the same information at 50/150/400 chars) and measures trigger rate. **This is a genuine, currently-open empirical question** — not something this round's sources answer, only one the eval design in sketch B can be pointed at directly.

**Fit.** This is an Eval question, not a Linter question (truterating accuracy is a model-behaviour fact, not a syntax fact) — the collection-wide trigger eval (sketch B) is the right instrument to run this as a controlled study once the collection has enough skills and enough historical description edits to compare.

## Concrete design sketches

### A. A description grammar for the Skill Standard

A structured template the Linter can mechanically check the *shape* of (not the *wording quality*, which stays an Eval concern):

```
description ::= what_clause trigger_clause disambig_clause?

what_clause      ::= <verb-first, third-person, one sentence: "Processes X" not "Helps with X">
trigger_clause    ::= "Use when " trigger_term (", " trigger_term)* "."
                      # at least 2 distinct trigger_terms; each names a genuinely
                      # different branch (collapse synonyms into one term)
disambig_clause   ::= "Not for " boundary_case ", see " sibling_skill_name "."
                      # required only when the collision Linter (sketch C) has
                      # flagged this skill against a sibling
```

Linter-checkable properties (deterministic, no model call):
- Length: within the open-standard 1,024-char cap and the Claude-Code 1,536-char listing cap; a *soft* target (e.g. first ~300 chars contain the full `what_clause` + first `trigger_term`) so front-loading survives truncation — per the docs' own "put the key use case first" mitigation.
- Person: third-person verb check (reject first/second person openers: "I can…", "You can…").
- Emphasis-word check: flag ALL-CAPS MUST/CRITICAL/ALWAYS/NEVER in the description text itself (not the body) given the overtriggering risk in deep dive 2 — Linter flags it as a warning, Eval decides if it's actually harmful for the current model generation.
- Disambiguation presence: if the collision Linter (sketch C) has a flagged sibling and no `disambig_clause` naming it exists, fail the Linter.
- Name-restated-in-description check: per `research/authoring-guidance`'s "context pointer" finding (don't restate identity the body already carries), flag a description that mostly repeats the skill's own name in different words.

What the grammar deliberately leaves to the Eval, not the Linter: whether the wording is "pushy" or "plain" (deep dive 2, model-generation-dependent), whether it's *specific enough* to be unambiguous (deep dive 6, a trigger-rate fact), and whether the chosen trigger terms actually match real user phrasing (requires the Store's transcript data, not static analysis).

### B. A collection-wide trigger eval design

Goal: replace "does skill X trigger on its own prompts" (today's shape) with "given the live listing of all N skills, which skill (if any) actually fires for a prompt, and is that the intended one" (a confusion matrix).

**Case pool construction:**
- For each skill, keep skill-creator's per-skill generation (8-10 should-trigger, 8-10 near-miss), but tag every case with `intended_skill` (or `none` for generic negatives) and `sibling_cluster_id` (the collision Linter's flagged groups, sketch C).
- **Pool, don't duplicate, near-misses across siblings**: a near-miss prompt generated for skill A that genuinely describes skill B's job is reclassified as a should-trigger case for B and a near-miss case for A simultaneously — one prompt, two roles, instead of regenerating it twice.
- Add a small fixed set of *generic negatives* (prompts unrelated to any skill in the collection) to measure baseline false-positive rate collection-wide, independent of any specific sibling pair.

**Run shape:**
- Each case runs against the *full, live skill listing* (not a single skill toggled on), 3 times (majority vote, per both tools' existing default), at the cheap/trigger-tier model the map's Harness note already specifies.
- Record, per trial: `triggered_skill` (the actual `Skill` tool-use target, or `none`).

**Scoring — the confusion matrix:**
- Rows = `intended_skill` (or `none`), columns = `triggered_skill` (or `none`) at majority vote.
- Per-skill precision/recall/F1 from the matrix; a collection-wide macro-F1 as the single headline number for the Improvement Loop to track release over release.
- **Sibling confusion rate**: off-diagonal mass restricted to pairs the collision Linter already flagged, as a fraction of all trials involving that pair's cases — this is the number that tells you whether the (cheap, deterministic) Linter signal actually predicts (expensive, model-run) real confusion, which is itself worth tracking as a Linter-quality metric.
- **Background confusion rate**: the same off-diagonal measurement restricted to pairs the Linter did *not* flag, as a control — a persistently high background rate would mean the collision Linter is missing real confusion pairs (false negatives in the Linter itself).

**Store schema (sketch):**
```
trigger_eval_runs(run_id, started_at, collection_commit_sha, model_id, cost_usd)
trigger_eval_cases(case_id, prompt_text, intended_skill, sibling_cluster_id, is_generic_negative)
trigger_eval_trials(run_id, case_id, trial_n, triggered_skill_or_none)
```
Per-user SQLite, never committed (map's Store rule); only derived aggregates (macro-F1, per-pair confusion rates, never raw `prompt_text`) are the kind of "anonymised findings" the map says may reach the public repo.

**Cost control at 50-200 skills.** A full all-pairs rerun every time is the collection-wide equivalent of the per-skill cost blowup in deep dive 3. Prioritise: (1) every pair the collision Linter currently flags, every run; (2) a random sample of currently-unflagged pairs each run, rotating through the full pair set over several runs rather than all at once (to catch Linter false negatives without paying for all of them every time); (3) full-matrix re-run only on a schedule (e.g. before a tagged release), not on every push — directly mirroring `research/skill-evals`'s recommendation to use `--ablation none` for cheap smoke tests and the full comparison only on a schedule.

### C. A description-collision Linter rule

```
for each pair (skill_i, skill_j) in collection:
    if not schema_substitutable(skill_i, skill_j):   # skills have no formal
        continue                                      # input schema today —
                                                        # approximate with shared
                                                        # trigger_term overlap
                                                        # from the grammar (sketch A)
    if opposing_verb_pair(skill_i.what_clause, skill_j.what_clause):
        continue   # read/write, create/delete, publish/draft, lint/eval, etc.
    sim = cosine(embed(strip_domain_terms(skill_i.description)),
                 embed(strip_domain_terms(skill_j.description)))
    name_sim = edit_distance(skill_i.name, skill_j.name)  # mcp-lint's signal:
                                                            # ≤2 edits, ≥4 chars
                                                            # is the "nastier"
                                                            # failure mode
    if sim > collection_calibrated_threshold or name_sim flagged:
        emit collision(skill_i, skill_j, sim, name_sim, shared_trigger_terms)
```

- `embed(...)` uses a **small, local, non-generative** sentence-embedding model (not an LLM call) — this is the design decision that keeps the rule Linter-eligible (deterministic, free, no sampling variance) rather than Eval-eligible. State this explicitly in the Standard; it is a real fork in the road, not a detail.
- `domain_terms` to strip: collection-wide IDF-style — any token appearing in a large fraction of all descriptions (e.g. this collection's own "skill," "repo," "work item," "pull request") contributes little to distinguishing any one pair and should be down-weighted before cosine, per the dev.to critique's finding that un-stripped domain vocabulary is exactly what makes raw cosine fail.
- `collection_calibrated_threshold` must be calibrated against a small, hand-labelled set of this collection's own confusable/non-confusable pairs before being fixed — neither the MDPI paper's 0.70/0.85/0.90 nor the dev.to critique's 0.42-0.48 (post-gating) range transfers un-recalibrated, since they're different pipelines (raw sentence-embedding cosine vs. TF-IDF-post-gating cosine).
- Output is a **warning**, not a hard fail: a flagged pair either gets a `disambig_clause` (sketch A) added to one or both descriptions, or an explicit human override comment in the PR, consistent with the map's "human always merges" rule — the Linter surfaces the collision, it doesn't adjudicate the fix.
- Runs at author-time (pre-merge, against the full live collection) and on a schedule (to catch collisions introduced by description drift over time without anyone editing the colliding pair directly, e.g. two skills independently converging after unrelated rewrites).

### D. An optimisation loop yielding Improvement Proposals

1. **Trigger**: a collection-wide trigger eval run (sketch B) flags a skill below its precision/recall threshold, or the collision Linter (sketch C) flags a new or worsened sibling pair.
2. **Context assembly**: pull the flagged skill's current description, its train-split failure cases (never test-split — skill-creator's rule, reused directly), and, when available, Store-captured real transcripts where this skill over/under-triggered (per issue #7's `attributionSkill`-tagged transcript signal) — mixing synthetic and real prompts directly addresses risk 1 in deep dive 5 (generator-style overfitting).
3. **Propose**: a reflective rewrite step in the GEPA/OPRO mould — the proposing model is shown the failing cases *and a stated diagnosis of why*, not just a bare score, and asked for k candidate rewrites, not one.
4. **Dual-gate re-score** (the actual new idea here, not present in skill-creator, OPRO, or GEPA alone): each candidate is scored on two axes — (a) train-split trigger rate for the skill itself, cheap-model/3-run, skill-creator's existing method; (b) a fresh collision-Linter pass against the *whole* collection with the candidate description substituted in, to catch "fixed A, broke B."
5. **Selection**: keep the non-dominated set (GEPA's Pareto-frontier idea, applied to this two-axis problem) rather than collapsing to a single "best" candidate; advance only candidates that improve or hold axis (a) *and* do not worsen axis (b) to the held-out test split for final confirmation (skill-creator's anti-overfitting rule, reused).
6. **Emit an Improvement Proposal**: a PR containing the description diff, before/after train+test trigger rates, before/after collision report, and a cost ledger for the loop itself (number of model calls spent) — a human merges, per the map's rule.
7. **Explicit regression guard**: the Improvement Loop should re-run the *entire* collection's trigger eval (sketch B), not just the one skill's, before the Proposal is considered mergeable — a locally-improved skill that raises collection-wide collision has made the collection worse even though its own number went up.

## Value/cost ratings

| Idea | Value | Cost | Reason |
|---|---|---|---|
| A. Description grammar | High | Low | Deterministic, mechanically checkable today; directly resolves round-one's unreconciled char-cap disagreements by giving the Linter one concrete shape to enforce instead of two unreconciled numbers. |
| B. Collection-wide trigger eval (confusion matrix) | High | Med | The one evaluation shape that actually measures this lead's subject (sibling confusion); cost is real but boundable via the pair-prioritisation strategy in the sketch, and it reuses existing cheap-tier trigger-run mechanics almost unchanged. |
| C. Description-collision Linter rule | High | Low-Med | Deterministic if built on a local embedding model (true Linter cost: near-zero, one-time calibration effort); value is high because it's the input both A's disambig_clause requirement and B's pair-prioritisation strategy depend on — this is the load-bearing primitive for the whole lead. |
| D. Optimisation loop → Improvement Proposals | Med-High | Med-High | Highest ambition and clearest "better than public state of the art" claim (nobody wires GEPA/OPRO-style reflection to a collection-wide collision regression guard today), but also the most speculative sketch here — depends on B and C existing first, and its own overfitting risks (deep dive 5) need the Store's real-transcript mitigation to be trustworthy, which is itself unbuilt. |
| 2. Testing pushy-vs-plain wording on current models | Med | Low | Cheap to run (reuses existing trigger-eval machinery almost as-is) and resolves a named, first-party, currently-unresolved contradiction directly relevant to every skill's `description`; capped at Medium value because it's a one-time calibration fact about current models, not a structural capability. |
| Chasing precise "safe skill count" thresholds (10-20 / 40-50) | Low | — | The specific numbers in circulation are unverified industry-blog claims, not supported by the one paper found that was positioned to state them; not worth encoding into the Standard without this collection's own measurement (which sketch B produces as a side effect anyway). |

## Which grilling tickets this affects

- **#9 (anatomy + frontmatter)**: the description grammar (sketch A) is a concrete frontmatter-field proposal; the 1,536 vs. 1,024 vs. 500-line/5k-token unreconciled budgets (round one) get a resolution path here (pick the grammar's soft/hard length targets explicitly).
- **#10 (size + atomicity + reuse)**: a collision flagged by sketch C is frequently a sign two skills should merge, or one should split along the disambiguating verb — directly a split/merge-criteria question for this ticket.
- **#11 (naming + taxonomy)**: name-similarity flags (sketch C's `name_sim`) and sibling clusters are a taxonomy-gap signal; this lead's confusion-matrix output (sketch B) is a measured, not guessed, taxonomy health metric.
- **#12 (language + style)**: the pushy-vs-overtrigger conflict (deep dive 2) and the emphasis-word Linter check in sketch A are directly this ticket's subject matter.
- **#13 (harness architecture)**: the biggest single impact — sketch B establishes that Evals for this collection must run collection-wide, not purely per-skill, which is an architectural decision the Harness design (not yet specified, per map #1) needs to make explicitly; sketch C's Linter-vs-Eval fork (local embeddings only) is a concrete instance of the Linter/Eval boundary question the map itself raises.
- **#14 (Store schema + capture)**: sketch B's three-table schema is a direct proposal; sketch D's reliance on `attributionSkill`-tagged transcripts (issue #7) for overfitting mitigation is a concrete consumer of the telemetry-signals research that the Store-schema ticket needs to account for.

## Open questions

- **Listing order**: genuinely undocumented in Claude Code's own docs as of this pass. Does order affect trigger accuracy over a long, truncated listing (a "lost in the middle" risk)? Needs either a direct source (debug log inspection, or asking in the Agent Skills Discord/GitHub per `research/agent-skills-format`'s governance finding) or a dedicated eval varying only a skill's position in the listing.
- **Linter/Eval boundary for embeddings**: this doc assumes a local, non-generative embedding model keeps collision detection in the Linter tier. Is that the right line, or should the Standard treat *any* model-produced signal (even a deterministic local embedding) as Eval-tier on principle? This is a genuine design choice the map hasn't settled, not just an implementation detail.
- **Calibration threshold for collision detection**: needs an actual pass over this collection's own skills (a few dozen hand-labelled pairs) before any cosine threshold is fixed in the Linter — not resolved by this research round, which only confirms that borrowed thresholds from other pipelines don't transfer.
- **The 10-20/40-50 "safe zone" claim**: should be tracked down to its original source (if one exists) or explicitly discarded; this round could not locate a primary source for it.
- **Does Claude Code's listing truncation (drop least-invoked descriptions first) create a measurable cold-start penalty for newly-added skills in practice**, or is this theoretical? Needs a Store-side signal (new-skill trigger rate over its first N real sessions vs. an established skill) that doesn't exist yet — depends on the telemetry-signals and Store-schema tickets (#7, #14) being resolved first.
- **HumanMCP's and the "Scalable Cloud Tool Access" paper's numbers were not independently confirmed this round** (PDF extraction failed for the former; the latter wasn't directly fetched) — both are cited here via WebSearch synthesis only and should be re-verified against the papers' own tables before being relied on for a specific number in the Standard.
- **Should the Store capture per-session `/context` Skills-row size or `/skill-doctor` output directly**, to make listing truncation observable rather than inferred? This is a telemetry-signals (#7) question this lead depends on but does not resolve.

## Sources

- [Extend Claude with skills — Claude Code Docs](https://code.claude.com/docs/en/skills) — fetched directly, both the general listing mechanism and the "Skill descriptions are cut short" section specifically (budget fraction, per-entry char cap, overflow/drop-least-invoked behaviour, the pre-v2.1.196 `/context` bug, author-side mitigations). Primary source.
- Jiang et al., *LLMLingua* (arXiv:2310.05736) and Zhou et al., *IFEval* (arXiv:2311.07911) — carried over from `research/dense-language`, cited here only for the "no universal compression/length ratio" argument in deep dive 6.
- Yang et al., *Large Language Models as Optimizers* (OPRO), arXiv:2309.03409, Google DeepMind — fetched via search synthesis of the paper's own abstract/results (GSM8K +8%, BBH +50% over human prompts); code at [google-deepmind/opro](https://github.com/google-deepmind/opro).
- Agrawal et al., *GEPA: Reflective Prompt Evolution Can Outperform Reinforcement Learning*, arXiv:2507.19457, 2025 — fetched via search synthesis (outperforms GRPO by 10% avg/20% max with up to 35x fewer rollouts; beats DSPy's MIPROv2 by >10%, e.g. +12% on AIME-2025); code at [gepa-ai/gepa](https://github.com/gepa-ai/gepa).
- Patil et al., *Gorilla: Large Language Model Connected with Massive APIs*, arXiv:2305.15334 — Retriever-Aware Training concept, cited for the general "train/evaluate with retrieval in the loop" pattern; not directly reused in any sketch above but background for deep dive 3's framing.
- *RAG-MCP: Mitigating Prompt Bloat in LLM Tool Selection via Retrieval-Augmented Generation*, arXiv:2505.03275 — fetched directly (abstract/method/numbers): 13.62% baseline vs. 43.13% RAG-MCP tool-selection accuracy, >50% prompt-token reduction.
- "Too Many Tools, Too Much Confusion? Navigating Agentic Tool Selection at Scale," MDPI *Algorithms* 19(6):447, DOI [10.3390/a19060447](https://doi.org/10.3390/a19060447) — fetched directly: semantically-close-noise recall degradation (1.000 → 0.857 → 0.632 → 0.597 at 0/10/30/50 distractors), random-noise near-immunity (≥0.890 at 50), cosine-similarity collision thresholds (0.70/0.85/0.90), 41.9% collision reduction (117→68 pairs) from description augmentation, explicit absence of any endorsed "safe tool count" threshold.
- `mcpward` issue #22, "Description collision lint: near-identical descriptions, divergent input schemas," [github.com/TsvetanG2/mcpward](https://github.com/TsvetanG2/mcpward/issues/22) — fetched directly: proposal text only, no implementation/threshold given in the issue itself.
- "Why Cosine Similarity Fails to Catch Confusable MCP Tools," [dev.to/yash161004](https://dev.to/yash161004/why-cosine-similarity-fails-to-catch-confusable-mcp-tools-23ge) — fetched directly: TF-IDF-on-raw-text failure mode, schema-substitutability + verb-veto gating method, 14-tool/91-pair worked example with concrete scores.
- "mcp-lint v0.2: catching the near-duplicate tool names that make your agent confidently wrong," [dev.to/haoli](https://dev.to/haoli/mcp-lint-v02-catching-the-near-duplicate-tool-names-that-make-your-agent-confidently-wrong-4bpa) — via search synthesis only, not independently fetched; name-edit-distance signal.
- "Introducing mcp-tef," [stacklok.com](https://stacklok.com/blog/introducing-mcp-tef-testing-your-mcp-tool-descriptions-before-they-cause-problems/) — via search synthesis only; embedding similarity matrix concept, 0.87 example.
- "Scalable LLM Agent Tool Access in the Cloud," arXiv:2607.15593, and "HumanMCP: A Human-Like Query Dataset for Evaluating MCP Tool Retrieval Performance," arXiv:2602.23367 — **via WebSearch synthesis only**; HumanMCP PDF text-extraction failed in this pass (binary/compressed stream, no readable body recovered), neither paper's own tables were independently confirmed; numbers reported in deep dive 3 are explicitly flagged as unconfirmed.
- This round's inputs, all previously pushed, unmerged branches: `git show origin/research/authoring-guidance:docs/research/authoring-guidance.md`, `git show origin/research/dense-language:docs/research/dense-language.md`, `git show origin/research/skill-evals:docs/research/skill-evals.md`, `git show origin/research/agent-skills-format:docs/research/agent-skills-format.md`.
- Issue [#1](https://github.com/isakhauge/skills/issues/1) (map Notes, Decisions-so-far bullets for issues #2, #4, #5, #6, #7, #8) and issue [#15](https://github.com/isakhauge/skills/issues/15) (this ticket's own question) — fetched directly via `gh issue view`.
