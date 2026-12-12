# Deep dive: an evidence-based, Linter-enforceable Language Standard

Second-round deep dive for [#15](https://github.com/isakhauge/skills/issues/15), part of the map in [#1](https://github.com/isakhauge/skills/issues/1). Lead: can density, negation safety, emphasis wording and vocabulary be turned into rules a deterministic Linter and a budget-capped Eval Runner can actually enforce, with a safe way to compress a skill and verify the compression didn't break it.

Inputs: `docs/research/dense-language.md` (research/dense-language), `docs/research/authoring-guidance.md` (research/authoring-guidance), `docs/research/collection-survey.md` (research/collection-survey) — all read in full from their pushed branches.

`GLOSSARY.md` does not exist on `main` yet (confirmed: `git show origin/main:GLOSSARY.md` fails). Terms below follow the map's Notes (Skill, Skill Standard, Harness, Linter, Eval, Store, Improvement Loop, Improvement Proposal, Skill Suggestion, Authoring Skill) and flag where a new term is proposed.

## Summary

- Round one correctly split "dense" from "controlled"; this dive turns that split into two rule families with different owners: a deterministic **Linter** for vocabulary/glossary/surface metrics, and a budget-capped **Eval** for anything semantic (phrasing effects, negation risk, compression safety).
- 2026 compression literature has moved past a single global ratio: **instruction survival probability (Ψ)** and task-aware inference both show that *where* an instruction sits in a prompt and whether the task is reasoning-heavy predicts degradation better than a flat token-count target. A density budget should be set per task type, not per skill-count.
- NAFBench's own mechanics give a cheap, principled negation-risk signal: divergence across negation semantics only appears when conditions form a **cycle** (A depends on B depends on A) or there is more than one qualifying condition on a negative. That is a parseable structural pattern, not a vague "sounds risky" judgment.
- Anthropic's current first-party guidance is an explicit, dated reversal: **soften "CRITICAL: You MUST..." to "Use this tool when..."** for Opus 4.5/4.6 and later, because these models now overtrigger on aggressive language. This is guidance tied to *specific model names*, which means the Standard needs an Eval that is re-run per model generation, not a Linter rule fixed once.
- Cheap prose metrics (filler words, hedges, nominalizations, sentence length, passive voice, noun stacks, type/token ratio) are real and computable in a Bun linter for pennies — but a 2026 cross-dataset study found traditional surface-level readability metrics rank far behind model-based judgment for predicting human comprehension (average rank 8.6 of ~21 vs. top-4 for model-based metrics). They belong in the Linter as **warn-level** signals that route a skill to Eval review, never as **error-level** gates on their own.
- Glossary enforcement has three working mechanisms already in the wild: Vale's `substitution`/`swap` rule, textlint's `prh.yml` rule, and (already running in this exact session) the caveman plugin's floor-rule compression. `mattpocock/skills`'s `GLOSSARY.md` already has the exact term + `_Avoid_` + **"Flagged ambiguities"** log shape this repo should copy outright — read directly from its raw file.
- "Compress-then-verify" is not a new invention needed here: it is the caveman plugin's own `HONEST-NUMBERS.md` posture (measure your own task, accept only if the A/B is not negative) plus this repo's already-decided Eval mechanism (3-run majority vote, issue #5). The design sketch below wires those two into one CI step.
- Biggest open risk: no primary source measures whether a *compressed SKILL.md* specifically (as opposed to compressed general prompts) preserves instruction-following. The compress-then-verify loop is this repo's only way to get that evidence for its own skills, and it should be built expecting per-skill variance, not a universal ratio.

## Lead deep dives

### 1. Task-shaped compression tolerance

**Mechanism.** The original LLMLingua finding (already in `dense-language.md`: GSM8K retains 98%+ accuracy at 14-20x compression while BBH drops to 81-88% at the same ratios) says reasoning-heavy, multi-condition tasks degrade faster than sequential/arithmetic ones at identical compression ratios. 2026 work sharpens *why* and *how much further*:

- **"Compression Method Matters: Benchmark-Dependent Output Dynamics in LLM Prompt Compression"** ([arXiv:2603.23527](https://arxiv.org/abs/2603.23527)) runs a controlled replication across 5,400 API calls, three benchmarks, multiple providers, and introduces **instruction survival probability (Ψ)** — an estimate of whether task-critical prompt segments survive truncation — plus a **Compression Robustness Index (CRI)** for cross-benchmark comparison. At aggressive compression (r=0.3): DeepSeek's output length grew ~56x on MBPP (coding, Ψ≈0.15) but only ~5x on HumanEval (coding, Ψ≈0.72), while GPT-4o-mini stayed comparatively stable on both. The authors attribute the swing mainly to **prompt structure** (where task-critical instructions sit), not just task domain or provider. The abstract reports output-length/cost/energy effects, not accuracy numbers directly — treat the accuracy claim as inferred from LLMLingua, the Ψ/structure finding as this paper's own measured contribution.
- **EFPC** ("Towards Efficient and Flexible Prompt Compression", [arXiv:2503.07956](https://arxiv.org/pdf/2503.07956)) tests **task-aware inference**: prepending the task instruction before compressing, so the compressor knows what to protect. On LongBench single-doc QA this gives an 11.4% gain over LLMLingua-2 with 10% additional training data, and a 4.8% relative F1 improvement at 4x compression with only 1% additional data. The mechanism (not just the headline number) is the transferable idea: **compression needs to see what the instruction is actually for**, not just compress tokens blind.
- **"Prompt Compression in the Wild"** ([arXiv:2604.02985](https://arxiv.org/pdf/2604.02985)) measures LLMLingua at production scale (thousands of runs, 30,000 queries, three GPU classes): up to 18% end-to-end speedup when prompt length/ratio/hardware are well matched, with quality "statistically unchanged" on summarization, code generation and QA *inside that operating window* — but outside it, compression overhead can cancel the latency gain entirely. This is a cost/latency finding, not an instruction-following finding, but it is the clearest evidence that **compression has an operating window, not a universal setting**.

**Evidence quality.** All measured, primary (arXiv abstracts fetched directly 2026-12-12). None test an Agent-Skills-shaped SKILL.md specifically — all are QA/code/summarization benchmarks. Extrapolation to skill instructions is reasoned, not measured.

**Cost.** Classifying task type and computing Ψ-like survival estimates is cheap (static analysis of instruction position + a task-type tag) if the Standard asks an author to self-declare a task-type tag per skill, mirroring Anthropic's existing "degrees of freedom" trichotomy (high/medium/low) from `authoring-guidance.md`. Running an actual Ψ/CRI-style empirical measurement per skill is an Eval cost (model calls), not a Linter cost.

**Risks.** Self-declared task-type tags can be wrong or stale as a skill's instructions evolve; this needs periodic Eval re-validation, not a one-time Linter check at authoring time.

**Fit with map Notes.** Direct fit: "cheap model for triggers, strong model for judging" in the Harness maps onto "Linter checks the tag is present and consistent with structural signals (see sketch below); Eval periodically re-measures whether the declared budget still holds."

### 2. Layered-negation failure and a detector

**Mechanism.** NAFBench ("Not What You Meant: Can LLMs Follow a Specified Negation Semantics?", [arXiv:2609.27517](https://arxiv.org/abs/2609.27517)) is a procedural generator of solver-certified logic-program instances spanning four negation-semantics viewpoints (SLDNF, well-founded semantics, credulous/skeptical stable-model reasoning), solved by SWI-Prolog, a well-founded-semantics solver, and clingo. The structurally important fact for a detector: **the four semantics only diverge when the program contains a cycle through negation** — on acyclic programs all four agree. Reported numbers (from `dense-language.md`, confirmed against the paper): open models score 31-74% on the harder viewpoints; two unnamed frontier models hit 100% on the fixed-complexity set, but one dropped to 81% on "well-founded, undefined" cases, and all models flipped answers on over half of logically-equivalent rule reorderings.

**Reading for a detector.** The paper's own structural condition — divergence requires a **cycle** (a negative condition whose truth depends, through some chain, back on itself) or **multiple interacting qualifying conditions** on a negative — is directly checkable without a model call:

- Flag any instruction containing a negation word (`never`, `not`, `no`, `except`, `unless`, `without`) **plus two or more qualifying clauses** on the same negative (e.g. "never do X except when Y, unless Z"). This matches `dense-language.md`'s own recommendation to scrutinize "negation plus more than one qualifying condition."
- Flag a **cross-reference cycle**: condition A's exception references condition B, and B (directly or via C) references back to A, within the same skill's instructions — a cheap graph check once exceptions are extracted as a small dependency list, no NLP needed beyond spotting the trigger words and the thing each exception clause points at.
- Reorder-sensitivity ("all models flipped on over half of logically equivalent rule reorderings") suggests an Eval-side check, not a Linter one: for any instruction that trips the Linter's structural flag, generate one reordered paraphrase and check the Eval judge gives the same verdict both ways — a cheap, mechanical regression test built directly from the paper's own failure mode.

**Evidence quality.** Measured, primary, but the benchmark is synthetic logic programs, not agent instructions — the transfer ("compound negative conditionals in prose behave like negation cycles in logic programs") is a reasoned analogy, not a direct measurement. Flag as speculation: no cited study runs NAFBench-style cases through SKILL.md-shaped prose.

**Cost.** The Linter-side structural check (keyword count + simple cross-reference graph) is near-free. The reorder-paraphrase Eval check costs one extra model-judged comparison per flagged instruction — bounded by how rarely the structural pattern should occur in well-written skills (it should be rare if the Standard's "state the positive rule plus a short exception" guidance, already in `dense-language.md`, is followed).

**Risks.** False positives on legitimate layered exceptions that are actually simple (e.g. "never X except Y" with Y a single, non-cyclic condition) — tune the qualifying-clause threshold (≥2, not ≥1) to avoid flagging every reasonable exception clause.

**Fit with map Notes.** Deterministic part → Linter (warn, not error, since it's a heuristic over prose, not a parse failure). Eval part → Eval Runner, budget-capped, run only on flagged instructions rather than the whole skill.

### 3. Emphasis-word policy, exact current wording

**Mechanism.** Fetched directly from Anthropic's live prompting-best-practices page (`platform.claude.com`, confirmed current as of 2026-12-12, listing Claude Fable/Mythos 5.2 as latest models). Exact quote:

> "Claude Opus 4.5 and Claude Opus 4.6 are also more responsive to the system prompt than previous models. If your prompts were designed to reduce undertriggering on tools or skills, these models might now overtrigger. The fix is to soften any aggressive language. Where you might have said 'CRITICAL: You MUST use this tool when...,' you can use more normal prompting such as 'Use this tool when...' instead."

This is stated for *specific named models* (Opus 4.5, Opus 4.6), not as a universal rule for "current Claude models" — the page's general-principles section separately instructs "be clear and direct" and gives an unrelated example contrasting "NEVER use ellipses" (less effective) with an explanation of *why* (more effective), reinforcing `authoring-guidance.md`'s "explain the why" finding independently of the emphasis-word question. The same document also has a formatting-control pattern with ALL-CAPS DO NOT/NEVER still in active, current first-party use ("DO NOT use ordered lists... NEVER output a series of overly short bullet points") — i.e. Anthropic's own docs still use shouting in some contexts (reflexive formatting constraints) while explicitly deprecating it in others (tool/skill triggering). This is an internal distinction worth preserving, not a flat ban on emphasis words everywhere.

**Evidence quality.** First-party, dated, directly quoted — strong signal, not a benchmark. No measured before/after trigger-rate numbers are published; this is Anthropic's own product guidance based on their internal testing, stated as fact but not shown as a table.

**Cost.** Essentially free to apply as an authoring convention; the open cost is **re-validation per model generation** (per `authoring-guidance.md`'s Disagreement #3, still unresolved: does skill-creator's "pushy description" advice hold up against this guidance?). This argues for a dedicated Eval, not a Linter rule, because the correct answer is a function of which model the Harness currently targets.

**Risks.** A Linter rule banning `MUST`/`CRITICAL`/`ALWAYS`/`NEVER` outright would itself violate the "state what isn't discoverable" principle (sometimes a line genuinely is safety-critical and plain imperative loses urgency) and would conflict with the live doc's own still-shouty formatting examples. The rule should be scoped to **tool/skill-triggering phrases specifically** (the `description` field and any "use this when..." instruction), not prose generally.

**Fit with map Notes.** Linter: flag (warn) emphasis words in `description` and trigger-phrasing instructions, pointing at this quote as the rationale. Eval: measure actual trigger/overtrigger rate for the current target model(s) when a skill's description is rewritten plain vs. emphasized — directly answers `authoring-guidance.md`'s open question re: skill-creator's "pushy" advice.

### 4. Measurable prose metrics a Linter can compute cheaply

**Candidate metrics and mechanism.**

- **Filler-word / hedge lists**: lexicon lookup (e.g. "may", "suggests", "roughly", "kind of", "basically"). O(n) scan, trivially cheap in Bun.
- **Nominalization**: suffix-based detection (`-tion`, `-ment`, `-ance`, `-ity` on words that have a verb form), per the methodology used in the CHI-writing-change study ("Making Knowledge Accessible..." lineage of work found via search — detection "by suffix").
- **Passive voice**: a form of "be" followed within two tokens by a past participle (the exact operational definition found in the writing-style literature search above), e.g. "the file was deleted" vs. "Claude deleted the file."
- **Sentence length / noun stacks / type-token ratio**: standard, cheap, already implemented in many existing linters (Vale's `readability` extension, `alex`'s complexity checks).

**Evidence on correlation with instruction-following.** This is the weakest link in the whole lead, and should be stated plainly rather than assumed:

- A 2026 cross-dataset study, **"Readability Reconsidered: A Cross-Dataset Analysis of Reference-Free Metrics"** ([arXiv:2510.15345](https://arxiv.org/abs/2510.15345)), compared 15 traditional readability metrics against 6 model-based metrics across five English datasets and ~897 human judgments: the best *traditional* (surface-level) metric averaged rank 8.6 for correlation with human comprehension judgments, while four model-based metrics consistently ranked in the top four. The paper's own framing: surface-level text properties are a weak proxy for human-perceived comprehensibility; information content and topic matter more than surface cues. This is about human readability judgments, not agent instruction-following directly, but it is the closest primary evidence found, and it argues *against* trusting any single surface metric as a pass/fail gate.
- Separately (general web search, not a single paper, so weight accordingly): research on LLM-generated vs. human text finds LLM text already skews toward *more* nominalization, *more* passive voice and *more* structural complexity than human text in several studies, while at least one analysis found LLM text scored *lower* hedging and passive voice in a different genre/metric combination — i.e. the direction of the "good" value for some of these metrics is not even consistent across studies, let alone tied to instruction-following outcomes.
- No primary source found (in this dive or round one) directly measures "a SKILL.md with fewer hedges/passives/noun-stacks produces better instruction-following" as a controlled result. This is the gap `dense-language.md` already flagged generally; this dive confirms it remains unfilled after a dedicated search.

**Conclusion for the Standard.** Compute all of these — they are nearly free — but treat every one as a **warn-level Linter signal that routes to Eval**, never as an error gate by itself. The honest design is: "this skill scores unusually high on hedges/passives/noun-stacks relative to this collection's own baseline" (a relative, self-referential threshold, not an absolute "passive voice is bad" rule) triggers a human or Eval look, mirroring the Store's planned self-diagnosis role.

**Cost.** Near-zero compute; the real cost is establishing and maintaining the collection's own baseline distribution (one-time, then incremental).

**Risks.** Teaching authors to game surface metrics (e.g. mechanically converting every passive to active without improving clarity) would be a classic Goodhart failure; framing these as diagnostic-only, relative-to-baseline, warn-level signals mitigates this.

**Fit with map Notes.** Pure Linter territory (deterministic, cheap) feeding into the Store (baseline tracking) and, when a skill is an outlier, the Eval Runner (semantic judgment of whether the outlier status is actually a problem).

### 5. Glossary enforcement mechanics

**Mechanism — three concrete options, all confirmed by direct source reads:**

- **Vale `substitution` rule** (`docs.vale.sh/topics/styles/`, fetched 2026-12-12): a YAML rule with a `swap` map, each key the banned term, each value its replacement:
  ```yaml
  extends: substitution
  message: "Use '%s' instead of '%s'."
  level: warning
  ignorecase: true
  swap:
    e-mail: email
    utilize: use
    web site: website
  ```
  Vale also ships `Vale.Terms` (case enforcement for accepted terms) and `Vale.Avoid` (reports rejected terms) as built-in vocabulary rules, configured via accept/reject lists (exact file format not confirmed in this dive; `docs.vale.sh/keys/vocabularies` is the next read if Vale is chosen).
- **textlint `prh.yml`** (confirmed via `github.com/textlint-rule/textlint-rule-prh`, fetched 2026-12-12):
  ```yaml
  version: 1
  rules:
    - expected: jQuery
      pattern: /jquery/i
      specs:
        - from: jquery
          to: jQuery
  ```
  `expected` is the canonical term; `pattern`/`patterns` the banned form(s), with regex support (`/.../`, capture groups `$1`-`$9`); `specs` are self-testing examples that fail the rule file's own load if wrong; `options.wordBoundary` avoids partial-word false positives (its own example: `js` must not match inside `altJS`). Wired into `.textlintrc` via `rulePaths`; supports `--fix` autofix.
- **Custom Bun rule engine** (not yet built, but directly buildable): the map Notes already record (via `research/bun-runtime`, referenced not re-read in this dive) that `Bun.YAML` is a built-in parser. A glossary file with a YAML front-matter block (term → canonical + `_Avoid_` alias array) can be parsed natively with zero dependencies, and a flat alias→canonical map plus one word-boundary-safe regex per alias is a direct, dependency-free re-implementation of Vale's `swap`/prh's `expected`/`pattern` pattern, callable from `bun run lint`.

**Live prior art already present in this exact environment, worth naming directly:** the caveman plugin's ultracave mode (active for this very response, per the SubagentStart hook) already enforces a floor of never-compress tokens (negation words, numbers/units, code, paths, API names, error strings) and an explicit exemption for anything persisted outside chat — this is a *working*, observed instance of the "compress ephemeral, never compress persisted artifacts" rule `dense-language.md` recommended, running as a real system prompt rule rather than a hypothetical.

**Which fits the Bun harness best.** textlint's `prh.yml` is closest to copy-paste-ready and is a native npm/Bun dependency (Bun consumes npm packages directly). A from-scratch Bun rule reading the glossary's own YAML is marginally more work but has zero runtime dependency and can live in the same file as the human-readable glossary (see sketch below) rather than a parallel rule file that can drift from it — this second property is the stronger argument, since `collection-survey.md`'s anti-pattern #2 is exactly "frontmatter richness with no visible enforcement," i.e. two sources of truth silently diverging.

**Evidence quality.** Tool documentation (product docs, first-party to each tool), directly fetched; not benchmarked, but mechanically verified (own `specs` self-tests in prh, Vale's documented YAML schema).

**Cost.** Low — this is standard static-analysis tooling, O(file size) per skill, runs in CI on every PR.

**Risks.** A glossary that is only a side file nobody updates (`collection-survey.md`'s anti-pattern #1: 5 of 6 surveyed collections have no glossary at all) — mitigated by making the glossary itself the Linter's rule source (single file, see sketch), so adding a term and enforcing it are the same edit.

**Fit with map Notes.** Direct: "Glossary is enforced: an `_Avoid_` alias fails the Linter" is already a Decision on issue #1. This lead operationalizes it with a concrete file format and engine choice.

### 6. "Flagged ambiguities" log

**Mechanism.** Read directly from `mattpocock/skills`'s live `GLOSSARY.md` (raw file fetched 2026-12-12, exact text, not paraphrased):

```
## Flagged ambiguities

- "backlog" was previously used to mean both the *tool* hosting issues and the
  *body of work* inside it. Resolved: the tool is the **Issue tracker**;
  "backlog" is no longer used as a domain term.
- "backlog backend" / "backlog manager". Resolved: collapsed into **Issue
  tracker**.
```

Each entry: names the ambiguous wording, states the conflicting meanings it used to carry, ends with a "Resolved:" statement naming which meaning the glossary now adopts. This is a changelog for vocabulary decisions, not a style rule — it lets a future author (or agent) see *why* a term reads the way it does rather than re-litigating it.

**Evidence quality.** Direct primary read of the actual file this repo's own glossary convention is modeled on (per `collection-survey.md`'s finding that this repo's `_Avoid_` shape is already adopted from `mattpocock/skills`). Not a measured study — a structural pattern worth adopting because it already works in a collection with the exact same author-driven, human-merged governance model this repo has decided on.

**Cost.** Free — it's a markdown section, append-only.

**Risks.** None significant; the only discipline required is writing an entry *at the time* a term's meaning is settled, not retroactively.

**Fit with map Notes.** Directly extends the already-decided Glossary mechanism; also a natural home for recording the Standard's own disagreement resolutions (e.g. `authoring-guidance.md`'s "500 lines vs. 5k tokens" and ">100 vs >300 lines" disagreements, once resolved, belong here as much as in a GLOSSARY.md).

### 7. Compress-then-verify

**Mechanism.** No single primary source names this pattern for skills specifically, but every piece already exists in this repo's own stack and in directly observed prior art:

1. The caveman plugin's `HONEST-NUMBERS.md` (local copy, already cited in `dense-language.md`) states the exact epistemic posture wanted: report your own measurement, don't claim universal equivalence, and its companion rule ("turn Caveman off if your A/B is net-negative") is literally compress-then-verify at the level of a whole conversation style.
2. `caveman:caveman-compress` (a skill available in this very session, per the skills listing: "Compress a memory file such as CLAUDE.md or a todo list into caveman format... keeping a readable backup. Sends the file's text to the configured model provider") is a working, callable instance of "compress via model rewrite, keep the original" — the backup-keeping behavior is exactly the rollback path compress-then-verify needs.
3. This repo's own already-decided Eval mechanism (issue #5: `claude plugin eval` fits CI, 3-run majority vote, single-trial LLM-judge agreement ~80-87%) is the verification half.

Putting these together is a design task, not a literature gap — sketched concretely below.

**Evidence quality.** Each component individually evidenced (plugin documentation + this repo's own prior Decision); the combination is a design proposal, explicitly speculative as a *whole*, grounded in evidenced parts.

**Cost.** One compression model call (cheap model, e.g. for a `caveman-compress`-style rewrite) + the skill's existing Eval suite run twice (baseline + compressed), both already budgeted per the map's "budget-capped" Harness decision — this is additive cost only at the margin (one extra Eval run per compression attempt), not a new cost category.

**Risks.** Single-trial judge agreement of ~80-87% (issue #5) means a compressed version could pass by noise even if it actually regressed, or fail by noise even if it's fine — the loop needs the same 3-run majority vote as the main Eval gate, not a cheaper single trial, or the accept/reject decision itself becomes the least reliable part of the pipeline.

**Fit with map Notes.** This is the clearest single candidate for a concrete **Improvement Loop** mechanism (currently "not yet specified" on issue #1): a scheduled or on-demand job that tries compressing a skill, verifies via Eval, and opens an Improvement Proposal PR only on a verified, non-regressing win — human merges either way, as already decided.

## Concrete design sketches

### A. Rule catalogue (Linter + Eval, with IDs)

| Rule ID | Kind | Check | Owner | Rationale |
|---|---|---|---|---|
| `LANG-001` | error | glossary alias found (an `_Avoid_` term used instead of its canonical term) | Linter | already a Decision on #1 |
| `LANG-002` | warn | glossary term used with inconsistent casing (`Vale.Terms`-style) | Linter | cheap, mirrors Vale's built-in rule |
| `LANG-010` | warn | negation word + ≥2 qualifying clauses on the same negative | Linter | lead #2, structural, cheap |
| `LANG-011` | warn | exception-clause cross-reference cycle (A's exception points to B, B's to A/C...A) | Linter | lead #2, cheap graph check once exceptions are extracted |
| `LANG-012` | eval | reorder-paraphrase of a `LANG-010`/`LANG-011`-flagged instruction gets a different judge verdict | Eval | lead #2, directly modeled on NAFBench's reorder-sensitivity finding |
| `LANG-020` | warn | `MUST`/`CRITICAL`/`ALWAYS`/`NEVER` (all-caps or bolded) inside a `description` field or a tool/skill-triggering instruction | Linter | lead #3, scoped narrowly (not prose generally) |
| `LANG-021` | eval | trigger-rate / overtrigger-rate of a skill's `description`, plain vs. emphasized, on the Harness's current target model | Eval | lead #3, answers `authoring-guidance.md`'s open "pushy description" question |
| `LANG-030` | warn | hedge-word density, passive-voice density, nominalization density, mean sentence length, noun-stack length, type/token ratio — each **relative to this collection's own rolling baseline**, not an absolute threshold | Linter | lead #4, Goodhart-resistant by construction |
| `LANG-031` | eval | human/Eval-judge review triggered when a skill is a `LANG-030` outlier | Eval | lead #4, the metric alone cannot judge quality (2510.15345) |
| `LANG-040` | warn | a skill has no declared task-type tag (see sketch B) | Linter | lead #1, makes the density budget enforceable at all |
| `LANG-041` | eval | measured compression tolerance (Ψ-style survival check) exceeds the skill's declared task-type budget | Eval | lead #1 |
| `LANG-050` | error | runtime instruction text (SKILL.md body an agent reads while working) is compressed/terse while a persisted-artifact section (docs, PR text, issue text the skill tells the agent to write) is also compressed | Linter | lead #5/#7 floor rule: never compress what a different reader sees without the compressing agent present |

Rule IDs follow `collection-survey.md`'s pattern #8 (name the invariant, not the tool) and directly answer map issue #1's open "rule ids the Linter cites" question.

### B. Task-type density budget

Add a required `metadata.task-type` field (or a body-level tag if `metadata` is reserved for other use — six keys already survive per issue #2's Decision, so this needs to fit inside `metadata` or be a new convention) with three values, modeled on `authoring-guidance.md`'s existing "degrees of freedom" trichotomy so authors are not learning a second taxonomy:

| `task-type` | Analogy | Max compression ratio (initial, to be tuned via Eval) | Rationale |
|---|---|---|---|
| `sequential` | GSM8K-like, low-freedom scripts | up to ~14-20x | LLMLingua: GSM8K retains 98%+ accuracy at this range |
| `mixed` | medium-freedom, parameterized | up to ~5x | LLMLingua: BBH retains ~88% at 5x, the knee of the curve |
| `judgment` | BBH-like, high-freedom, multi-condition reasoning | up to ~3x | LLMLingua: BBH is flat (no measurable loss) only up to ~3x |

This is explicitly a *starting* budget, not a final one — `dense-language.md`'s own "measure, don't assume" posture and the Ψ/CRI findings mean the real ceiling should come from running this repo's own skills through compress-then-verify (sketch D) and recording the result per task-type in the Store, then tightening or loosening the table from observed data rather than from benchmark analogy alone.

### C. Glossary file format extension

Single file, machine- and human-readable at once (avoids the "two sources of truth drift" anti-pattern):

```markdown
---
glossary:
  - term: Issue tracker
    avoid: [backlog manager, backlog backend, issue host]
  - term: Skill Standard
    avoid: [style guide, lint spec]
---

# GLOSSARY.md

## Issue tracker
The tool that hosts a repo's issues...
_Avoid_: backlog manager, backlog backend, issue host

## Skill Standard
...

## Flagged ambiguities

- "backlog" was previously used to mean both the tool and the body of work
  inside it. Resolved: the tool is the **Issue tracker**; "backlog" is no
  longer a domain term.
```

The Linter reads only the YAML front matter via `Bun.YAML` (no markdown parsing needed for enforcement); humans read the prose body, which must stay in sync with the front matter — a Linter check (`LANG-001`'s prerequisite) verifies every `_Avoid_:` line in the prose matches an entry in the front matter, so the two can't silently diverge. The "Flagged ambiguities" section is prose-only, append-only, never parsed — it's a human/agent-readable decision log, matching mattpocock's working version exactly.

### D. Compress-then-verify loop

```
INPUT: a skill S with its current SKILL.md body B, and its existing Eval suite E(S)

1. baseline := run E(S) against B, 3-run majority vote (existing Harness mechanism)
2. candidate := compress(B) via either:
     a. a caveman-compress-style model rewrite (cheap model), respecting the
        LANG-050 floor: never touch persisted-artifact sections
     b. a mechanical rule (drop articles/connectives, one term per concept)
        for a first, zero-cost pass before falling back to (a)
3. result := run E(S) against candidate, 3-run majority vote
4. IF result.pass_rate >= baseline.pass_rate - tolerance:
     - record {skill: S, ratio: len(B)/len(candidate), task_type, baseline, result}
       to the per-user SQLite Store
     - open an Improvement Proposal PR replacing B with candidate,
       citing the measured baseline/result pair in the PR body
     - a human merges or rejects, per the already-decided Improvement Loop model
   ELSE:
     - discard candidate, keep B unchanged
     - record the failed attempt and its ratio to the Store anyway
       (a skill that resists compression at ratio X is itself a useful
       signal for tightening sketch B's per-task-type budget table)
5. tolerance is NOT zero: given single-trial judge agreement of ~80-87%
   (issue #5), a flat pass_rate >= baseline check on noisy 3-run votes
   needs a small band (e.g. majority vote must not flip on more than one
   of the Eval suite's scenarios) rather than requiring a literally
   identical pass rate, or it will reject good compressions on judge noise
```

Store schema addition (sketch, for issue #14's "Store schema+capture" ticket): a `compression_attempts` table with columns `skill_id, attempted_at, task_type, ratio, baseline_pass_rate, result_pass_rate, accepted (bool), eval_run_ids (fk)`. This is the first concrete per-skill row this dive proposes for the Store beyond what issue #7's telemetry research already covers, and it is exactly the kind of "derived, anonymised finding" the map Notes say may reach the public repo (aggregate ratio/accept-rate stats, not raw transcript content).

## Value/cost rating

| Idea | Value | Cost | Reason |
|---|---|---|---|
| Task-type density budget (sketch B) | High | Low | Turns three disconnected benchmark findings into one authoring-time field and a Linter check; directly resolves `dense-language.md`'s "pick a ceiling per instruction type" recommendation |
| Negation structural detector (`LANG-010/011/012`) | High | Low | Free Linter check, NAFBench gives a principled (not arbitrary) trigger condition, Eval cost only on the rare flagged case |
| Emphasis-word policy as Eval, not fixed Linter rule (`LANG-020/021`) | High | Med | The evidence is explicitly model-generation-dependent (named models only); building it as a re-runnable Eval rather than a frozen rule is the only way to not go stale by the next model release |
| Glossary file format + Flagged-ambiguities log (sketch C) | High | Low | Already a Decision on #1 to enforce the glossary; this just gives it a concrete, drift-proof file shape with working prior art from `mattpocock/skills` |
| Compress-then-verify loop (sketch D) | High | Med | Needs no new research literature, only wiring together three things this repo has already decided (Eval, Store, human-merged Improvement Loop); cost is one extra Eval run per attempt, which is bounded by how often it's triggered (scheduled, not per-PR) |
| Cheap prose metrics as warn-only, baseline-relative signals (`LANG-030/031`) | Med | Low | Free to compute, but 2510.15345's finding that surface metrics rank far below model judgment means they can only ever be a routing signal, not a quality gate — capping their own ceiling of usefulness |
| Vale vs. textlint vs. custom Bun engine choice | Med | Low | All three work; the custom engine is marginally more work but removes a drift risk (sketch C) that `collection-survey.md` flags as a real anti-pattern elsewhere, so it is probably worth the extra build cost — not a close call either way, hence Med not High |

## Which grilling tickets this affects

- **#12 (language+style)** — directly, almost entirely: every finding and sketch above is language-standard material.
- **#9 (anatomy+frontmatter)** — the proposed `metadata.task-type` field (sketch B) and the glossary front-matter block (sketch C) both touch frontmatter shape, which #9 owns; needs reconciling with whichever six-key frontmatter shape #9 lands on.
- **#13 (harness architecture)** — the compress-then-verify loop (sketch D) is a Harness/CI design, not just a language rule; #13 needs to decide where this job runs (scheduled vs. on-demand, per the map's still-open Improvement Loop cadence question) and how it's budget-capped alongside the main Eval gate.
- **#14 (Store schema+capture)** — the `compression_attempts` table (sketch D) is a concrete proposal for #14 to accept, reject, or fold into whatever telemetry shape issue #7's findings already drive.
- **#10 (size+atomicity+reuse)** — the task-type density budget (sketch B) interacts with `authoring-guidance.md`'s unresolved "500 lines vs. 5k tokens" disagreement: a `judgment`-type skill compressing less means it needs more size headroom than a `sequential`-type skill of the same apparent length, which #10's size rule should account for.
- **#11 (naming+taxonomy)** — minor: the `task-type` tag (sketch B) is adjacent to but distinct from naming/taxonomy; worth flagging to #11 so the two tags aren't accidentally merged into one field.

## Open questions

- Does a Ψ-style instruction-survival estimate actually transfer to SKILL.md-shaped prose, or only to the QA/code-benchmark prompt shapes all three 2026 compression papers tested? No primary source answers this; it can only be answered by this repo's own compress-then-verify data once built.
- Where should the `task-type` tag live given only six frontmatter keys survive the Skills API (issue #2's Decision) — inside `metadata`, or as a body-level convention the Linter reads from a fixed heading? This is a direct dependency on #9's frontmatter decision.
- Is a single global tolerance band for sketch D's accept/reject step (step 5) right, or should it vary by task-type too (a `judgment`-type skill might need a tighter band than a `sequential`-type one, mirroring sketch B's own logic)? Untested; first candidate for the Harness's own dogfood-Eval once built.
- Vale's `Vale.Terms`/`Vale.Avoid` vocab file format (accept.txt/reject.txt) was not confirmed in this dive (the fetched page named the rules but not their file format) — if Vale is chosen over a custom Bun engine, `docs.vale.sh/keys/vocabularies` needs a direct read before implementation.
- The "Flagged ambiguities" log and the task-type/density-budget table (sketch B) both belong, in spirit, in whatever document form the Standard ultimately takes (one `STANDARD.md` vs. rule-per-file, per issue #1's "Standard document form" open item) — this dive assumes a glossary-adjacent home but doesn't resolve the broader document-shape question, which is out of scope here.

## Sources

- This repo's issue [#15](https://github.com/isakhauge/skills/issues/15) and map [#1](https://github.com/isakhauge/skills/issues/1) (`gh issue view`, fetched 2026-12-12).
- `docs/research/dense-language.md` on `research/dense-language` (round-one finding, read in full via `git show`).
- `docs/research/authoring-guidance.md` on `research/authoring-guidance` (round-one finding, read in full via `git show`).
- `docs/research/collection-survey.md` on `research/collection-survey` (round-one finding, read in full via `git show`).
- Jiang et al., *LLMLingua*, 2023. [arXiv:2310.05736](https://arxiv.org/abs/2310.05736) — measured (cited via round-one finding, re-used here for the per-task-type budget table).
- *Compression Method Matters: Benchmark-Dependent Output Dynamics in LLM Prompt Compression*, 2026. [arXiv:2603.23527](https://arxiv.org/abs/2603.23527) — measured, fetched 2026-12-12.
- *EFPC: Towards Efficient and Flexible Prompt Compression*, 2025. [arXiv:2503.07956](https://arxiv.org/abs/2503.07956) — measured, fetched 2026-12-12.
- *Prompt Compression in the Wild: Measuring Latency, Rate Adherence, and Quality for Faster LLM Inference*, 2026. [arXiv:2604.02985](https://arxiv.org/abs/2604.02985) — measured, fetched 2026-12-12.
- *Not What You Meant: Can LLMs Follow a Specified Negation Semantics?* (NAFBench), 2026. [arXiv:2609.27517](https://arxiv.org/abs/2609.27517) — measured (cited via round-one finding; mechanics re-confirmed directly in this dive).
- *Readability Reconsidered: A Cross-Dataset Analysis of Reference-Free Metrics*, 2026. [arXiv:2510.15345](https://arxiv.org/abs/2510.15345) — measured, fetched 2026-12-12.
- Anthropic, *Prompting best practices*, platform.claude.com, fetched 2026-12-12 (current live version, listing Claude Fable/Mythos 5.2 as latest). [Link](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) — first-party, opinion/product guidance, directly quoted.
- Vale, *Styles* documentation, [docs.vale.sh/topics/styles](https://docs.vale.sh/topics/styles/), fetched 2026-12-12 — product documentation.
- textlint-rule-prh, [github.com/textlint-rule/textlint-rule-prh](https://github.com/textlint-rule/textlint-rule-prh), fetched 2026-12-12 — product documentation.
- `mattpocock/skills`, `GLOSSARY.md`, raw file fetched 2026-12-12: [github.com/mattpocock/skills/blob/main/GLOSSARY.md](https://github.com/mattpocock/skills/blob/main/GLOSSARY.md) — primary source, directly quoted (exact "Flagged ambiguities" section).
- Caveman plugin, local installed copy (this session's own active ultracave mode, and the `caveman:caveman-compress` skill listed as available in this session) — directly observed, not web-cited.
- This repo's own prior Decisions on issues [#2](https://github.com/isakhauge/skills/issues/2), [#5](https://github.com/isakhauge/skills/issues/5), [#7](https://github.com/isakhauge/skills/issues/7) (via map issue #1's Notes) — internal context, not re-fetched in full in this dive.
