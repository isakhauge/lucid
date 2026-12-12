# Research: dense controlled language for agent instructions

Wayfinder research ticket: [#6](https://github.com/isakhauge/skills/issues/6), part of the map in [#1](https://github.com/isakhauge/skills/issues/1).

Question: which writing style makes agent instructions shortest without losing meaning or compliance?

Terms below follow the repo glossary (Skill, Skill Standard, Harness, Linter, Eval, Improvement Loop).

## Summary

No primary source measures "dense controlled language" for agent instructions as a single
variable. The evidence splits into three separate, better-studied questions that a Skill
Standard has to combine:

1. **Compressing existing prompt text** (LLMLingua-style) can cut tokens 5-20x with small
   accuracy loss on reasoning benchmarks, but the loss grows fast past roughly 10x and is
   workload-dependent — not a license for arbitrary terseness.
2. **Following many small verifiable instructions** (IFEval) is already imperfect on
   frontier models at normal prompt lengths (GPT-4: ~77-85% depending on strictness),
   so density is not the current bottleneck — the instructions themselves are.
3. **Negation** is a specific, well-replicated weak point: older/open models are
   measurably bad at "do not X" framing; current frontier models have mostly closed
   that gap on direct negation but still regress on harder negation semantics.

Separately, Anthropic's own current guidance (late 2025/2026 model generation) says
emphasis words (CRITICAL, MUST, ALWAYS) now *overtrigger* rather than undertrigger
compliance, and recommends softening them — a direct, named reversal of older folk
wisdom that shouting at models helps. This is the single most load-bearing finding for
a Skill Standard's wording rules.

Controlled languages (ASD-STE100) and terse "caveman" style solve a different problem
(human/non-native-speaker readability, output token cost) with no measured link to
agent instruction-following; they're useful as rule sources and self-measurement
scripts, not drop-in guarantees.

## Evidence (measured)

- **Prompt compression preserves accuracy up to a point, then degrades, and the
  degradation is benchmark-dependent.** LLMLingua (Jiang et al., 2023,
  [arXiv:2310.05736](https://arxiv.org/abs/2310.05736)) reports, against uncompressed
  baselines of 78.85 (GSM8K) and 70.07 (BBH) exact-match: at 5x/3x compression,
  accuracy is flat (79.08 / 70.11, i.e. no measurable loss); at 14x/5x, GSM8K drops
  1.44 points (98.2% retained) while BBH drops 8.5 points (87.9% retained); at
  20x/7x, GSM8K retains 98.1% but BBH retains only 81.1%. **Reading:** compression
  tolerance is not a single ratio — reasoning-heavy, multi-step tasks (BBH) degrade
  much faster than arithmetic word problems (GSM8K) at the same nominal ratio. This
  is the closest primary evidence to "how much can you compress an instruction before
  compliance drops," and it says the safe ratio depends on task type, not on a
  universal number.
- **Instruction-following is imperfect well before density is a factor.** IFEval
  (Zhou et al., 2023, [arXiv:2311.07911](https://arxiv.org/abs/2311.07911)) tests 25
  verifiable instruction types (keyword inclusion/frequency, forbidden words, length
  constraints, formatting, case, punctuation, etc.) at normal prompt lengths. Reported
  accuracy: GPT-4 76.89% (prompt-level, strict) / 85.37% (instruction-level, loose);
  PaLM 2 Small 43.07% / 59.11%. **Reading:** a large share of instruction-following
  failure exists independent of prompt length or density — the instruction's clarity
  and the model's general capability dominate. This caps how much "density" alone can
  be expected to buy a Skill Standard.
- **Negation is a measured, replicated weak point, but frontier models have mostly
  closed the gap on direct cases.** "Language models are not naysayers" (Gubelmann &
  Handschuh/related authors, 2023, [arXiv:2306.08189](https://arxiv.org/abs/2306.08189))
  found GPT-neo/GPT-3/InstructGPT handle negated statements worse than affirmed ones,
  and that the gap does not shrink reliably with scale (the paper even reports an
  inverse trend on some negation benchmarks). More recent work,
  "Not What You Meant: Can LLMs Follow a Specified Negation Semantics?"
  ([arXiv:2609.27517](https://arxiv.org/abs/2609.27517)), using the NAFBench generator
  with solver-verified answers, found open-source models scoring 31-74% across four
  negation-semantics viewpoints ("unsolved"), while two unnamed frontier models reached
  100% on the main fixed-complexity set — but one strong model still dropped to 81% on
  harder "well-founded, undefined" cases, and all models flipped answers on over half
  of logically equivalent rule reorderings. **Reading:** "never/do not" phrasing is
  safe for simple negation on current frontier models, but still a measured risk for
  anything logically layered (e.g. "never do X except when Y and Z").
- **Current Anthropic models respond more strongly to the system prompt, which makes
  old emphasis habits actively harmful.** Anthropic's prompting documentation
  (platform.claude.com, prompt-engineering guidance, fetched 2026-12) states that
  recent Claude models (Opus 4.5/4.6 and later) are "more responsive to the system
  prompt than previous models," so prompts tuned to avoid undertriggering can now
  *overtrigger*, and the stated fix is to "soften any aggressive language" — the
  worked example is replacing "CRITICAL: You MUST use this tool when..." with
  "Use this tool when...". This is Anthropic describing measured behavior change
  across model generations, stated as product guidance rather than a published
  benchmark table — treat it as a strong first-party signal, not a peer-reviewed
  measurement.
- **Caveman-style terse output has a measured, mixed, and often small effect — and
  the plugin's own numbers say so.** The caveman plugin's own honesty page
  (`caveman/5.1.0/docs/HONEST-NUMBERS.md`, local copy under
  `~/.claude/plugins/cache/caveman/caveman/5.1.0/`) reports: median output-token
  reduction of 3% (caveman), 35% (ultracave), 9% (megacave) vs a plain "Answer
  concisely" control (n=10, single run); third-party A/Bs ranged from a JetBrains
  blog test (86 coding tasks, 8.5% fewer output tokens, "no measurable quality loss,"
  p=0.82) to a user-reported *net token increase* in one Cursor A/B (4.3M vs 1M
  tokens, with caveman, unreproduced) and a near-zero (±0.2%) bill effect across 662
  sessions in another third-party test. The page's own conclusion: output shrinks,
  but session cost is dominated by input and cache re-reads that an output-style rule
  cannot touch, and compression can be net-negative depending on billing model and
  agent retry behavior. **Reading:** this is the single most relevant "does terseness
  survive contact with reality" data point for the ticket, and it is explicitly
  self-skeptical — exactly the posture a Skill Standard's Eval harness should copy
  (measure your own task, don't trust a universal percentage).

## Practice (opinion)

- **Anthropic's "be clear and direct" guidance** (platform.claude.com prompt
  engineering docs) is stated as practitioner advice, not benchmark-backed: be
  specific about output format, provide steps as numbered lists when order matters,
  and use the "show it to a colleague with no context" test for ambiguity. No
  measured study is cited for these specific claims; they are Anthropic's design
  recommendation, consistent with but not proven by the IFEval/LLMLingua findings
  above.
- **ASD-STE100 (Simplified Technical English)** is a controlled natural language —
  ~900 approved words, one word/one meaning/one part of speech, sentences capped at
  20 words (procedures) or 25 (description), mandated active voice except when the
  agent is unknown, restricted verb tenses, noun clusters capped at three words, one
  instruction per sentence. It was built by AECMA/ASD for non-native-English aircraft
  maintenance technicians starting in the 1980s, became ASD-owned and free from Issue
  6 (2013), and became an international standard at Issue 9 (January 2025). No cited
  study measures comprehension or error-rate improvement versus plain English for
  STE; the closest claim found (via Wikipedia's summary of secondary commentary) is
  an uncited assertion that writers find it hard to apply correctly — itself opinion,
  not measurement. STE is opinion/best-practice material with a 40-year adoption
  track record in a human-reader domain, not agent-reader evidence.
- **Caveman/ultracave style rules** (local plugin copy,
  `~/.claude/plugins/cache/caveman/caveman/5.1.0/`) are a worked example of a
  controlled, terse vocabulary for agent-facing instructions: drop articles/copulas,
  one word when one word suffices, never restate a fact, preserve a fixed "floor" of
  un-compressible tokens (code, paths, API names, error strings verbatim, negation
  words, numbers/units), and explicitly exempt anything persisted outside chat
  (code, comments, commits, docs, issues, PRs, tickets) from compression. That last
  rule — persisted artifacts stay in full prose — is itself a design opinion worth
  reusing directly in a Skill Standard: compress ephemeral chat, never compress
  what another human or system will read later without the compressing agent present
  to clarify.

## Controlled languages

| Property | ASD-STE100 | Caveman/ultracave |
|---|---|---|
| Reader | Human (non-native English technician) | LLM agent |
| Core mechanism | ~900-word approved dictionary, banned synonyms, sentence-length caps | Drop fillers/connectives, one word per concept, floor of never-cut tokens |
| Enforcement | Human editorial review, now also NLP checkers in some toolchains | Self-reports via `/caveman-stats`; no automated linter equivalent found |
| Evidence basis | 40-year adoption, no cited comprehension study | Plugin's own small-n eval + mixed third-party A/Bs (see above) |
| Relevant transfer to a Skill Standard | Glossary-as-approved-vocabulary model: a defined term list with banned aliases (`_Avoid_`) is a direct STE pattern already present in this repo's GLOSSARY.md | The "persisted artifacts stay in full prose" rule, and the explicit floor of never-compress tokens (negation words, numbers, code) |

Both are "controlled languages" in the same formal sense — a restricted vocabulary and
sentence form, with an approved/banned word list — pointed at different readers.
Neither has a primary-source causal study of instruction-following improvement; both
have an adoption or self-report track record instead.

## Prose linters compared

| Tool | Language/runtime | Mechanism | Vocabulary enforcement | Bun/Node fit |
|---|---|---|---|---|
| **Vale** | Standalone Go binary (no Ruby/Python/Node runtime) | YAML style rules (e.g. `substitution` maps banned term → preferred term) checked against parsed markup, skipping code/URLs | Yes — `vale sync` pulls published styles (Microsoft, Google), and custom YAML rules can enforce an arbitrary approved/banned word list | Runs as an external binary invoked from a Bun script or CI step; no dependency conflict since it isn't a Node package |
| **textlint** | Node.js / npm | Pluggable rules, each its own npm package; parses Markdown/plain text natively | Yes, via community rule packages (e.g. terminology/prh-style rules), though not built in by default | Installs directly via Bun (Bun consumes npm packages); native fit |
| **alex** | Node.js (ESM-only, Node 14+) | `retext`/`unified` ecosystem; flags insensitive/inconsiderate wording via `retext-equality`/`retext-profanities` | Narrow — inclusive-language only (gendered terms, ableist language, profanity), not general terminology | Installs via Bun; complements rather than replaces a glossary linter, since its vocabulary is fixed to inclusivity concerns |

None of the three natively implements "glossary term with banned aliases fails the
build" out of the box; Vale's substitution rules are the closest fit and are the
simplest to point at this repo's GLOSSARY.md `_Avoid_` lists. textlint is the most
native to a Bun/Node toolchain if a Linter needs to run entirely inside `bun run`
without shelling out to an external binary. alex is a narrow addition for inclusive
language, not a substitute for either.

## Implications for a skill Language Standard

- **Separate the two things this ticket conflates.** "Dense" (fewer tokens) and
  "controlled" (restricted, approved vocabulary) are different levers with different
  evidence. A Language Standard should state both as separate rules: a vocabulary
  rule (glossary terms only, banned aliases, STE-style one-word-one-meaning) and a
  compression rule (how terse, and where compression is and isn't allowed).
- **Don't compress persisted artifacts.** The caveman floor rule — chat gets
  compressed, anything another reader will see later (SKILL.md body, docs, PR text,
  issue comments) stays full prose — is directly reusable. A Skill Standard should
  apply density rules to runtime instruction text (the part an agent reads while
  working) and exempt anything a human or a different agent session reads without
  the authoring context present.
- **Treat emphasis words as a live compatibility risk, not a style preference.**
  Given Anthropic's current-model guidance that MUST/CRITICAL now overtriggers, a
  Skill Standard should default to plain imperative phrasing ("Use X when Y") and
  reserve MUST/NEVER for genuinely safety- or correctness-critical lines, re-checked
  against current model behavior rather than fixed once. This argues for an Eval
  (not just a Linter rule) that tests triggering/overtriggering on the target models,
  since the correct answer changes across model generations.
- **Be deliberate about negation, scaled to logical complexity.** Simple negative
  instructions ("never do X") are safe on frontier models per the newer negation
  study. Layered conditions on a negative ("never X, except when Y, unless Z") are a
  measured risk even for strong models. A Language Standard should prefer: state the
  positive rule plus a short exception clause, rather than compound negations, and
  should flag (via Eval, not Linter, since this is semantic) any instruction with a
  negation plus more than one qualifying condition for extra scrutiny.
- **Pick a compression ceiling per instruction type, not one global ratio.**
  LLMLingua's finding that reasoning-heavy content degrades faster than
  simple/arithmetic content at the same compression ratio suggests a Skill Standard
  should not set one token-budget rule for all skills. A skill whose instructions are
  mostly sequential/procedural (closer to GSM8K's structure) can tolerate more
  compression than one whose instructions require the agent to weigh multiple
  conditions at once (closer to BBH's structure).
- **Measure, don't assume — and publish the method, not just a number.**
  HONEST-NUMBERS.md's posture (own small-n result, explicit "no quality-equivalence
  claim published," third-party results shown even when they contradict the
  project's own) is the right template for this repo's Eval Runner: any claim a
  denser instruction "works as well" should ship with its measurement method and
  sample size, and the Eval harness should allow a skill to fail density checks if a
  task-specific A/B shows regression, mirroring "turn Caveman off if your A/B is
  net-negative."
- **Use the Linter for vocabulary, the Eval for density/phrasing effects.**
  Glossary/approved-vocabulary enforcement (STE-style, this repo's `_Avoid_` lists)
  is deterministic and belongs in the Linter — Vale's substitution rules or a
  textlint custom rule are both viable, with textlint fitting the Bun toolchain
  natively and Vale fitting as an external binary if richer style packages are
  wanted. Whether a given phrasing (terse vs. verbose, MUST vs. plain, negative vs.
  positive) actually changes agent behavior is not deterministic and belongs in the
  Eval Runner, run against the current model generation, not fixed in the Linter.

## Sources

- Jiang et al., *LLMLingua: Compressing Prompts for Accelerated Inference of Large
  Language Models*, 2023. [arXiv:2310.05736](https://arxiv.org/abs/2310.05736) /
  [HTML](https://arxiv.org/html/2310.05736v2) — measured.
- Zhou et al., *Instruction-Following Evaluation for Large Language Models (IFEval)*,
  2023. [arXiv:2311.07911](https://arxiv.org/abs/2311.07911) /
  [HTML](https://arxiv.org/html/2311.07911) — measured.
- *Language models are not naysayers: An analysis of language models on negation
  benchmarks*, 2023. [arXiv:2306.08189](https://arxiv.org/abs/2306.08189) — measured.
- *Not What You Meant: Can LLMs Follow a Specified Negation Semantics?*, 2026.
  [arXiv:2609.27517](https://arxiv.org/abs/2609.27517) — measured.
- Anthropic, prompt engineering documentation (clarity guidance, model-specific
  emphasis-word guidance), platform.claude.com, fetched 2026-12.
  [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) —
  opinion/product guidance, first-party.
- ASD, *Simplified Technical English (ASD-STE100)* — summary via
  [Wikipedia: Simplified Technical English](https://en.wikipedia.org/wiki/Simplified_Technical_English),
  fetched 2026-12 (the ASD-STE100 official site, asd-ste100.org, returned HTTP 403 to
  automated fetch at research time) — opinion/adoption record, no cited measurement.
- Caveman plugin, *Honest Numbers*, local copy:
  `~/.claude/plugins/cache/caveman/caveman/5.1.0/docs/HONEST-NUMBERS.md` — measured
  (small-n, self-reported) plus cited third-party A/Bs.
- Vale documentation, [vale.sh](https://vale.sh/) — product documentation.
- textlint, [textlint.org](https://textlint.org/) — product documentation.
- alex, [github.com/get-alex/alex](https://github.com/get-alex/alex) — product
  documentation.
- This repo's `GLOSSARY.md` (terms: Skill, Skill Standard, Harness, Linter, Eval,
  Store, Improvement Loop) and issue
  [#1](https://github.com/isakhauge/skills/issues/1) (map Notes) — internal context.
