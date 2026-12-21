# Identity framing, terms of art and principle-first skill bodies

Research for ticket #126 (map #125). Question: do identity framing ("You are a Socratic crucible…"), named expert lineages, defined terms of art and principle-first bodies measurably improve skill output and routing on current Claude models, compared with procedural "Done when" steps?

## Answer

The evidence does not support the thesis as a whole, and it does not refute it either. It supports a smaller claim than the prompt makes.

1. **Routing:** No study tests an identity hook or metaphor in a skill or tool description. Anthropic's guidance and the description-optimization literature say routing is driven by specificity: what the skill does, when to use it, key trigger terms, and disambiguation from siblings. A metaphor-first description can only help if it keeps those. Confidence that the identity hook itself improves routing: **low (untested)**.
2. **Output quality:** Role prompts do not reliably improve accuracy on objective tasks. They do shift tone, style and alignment-type behaviour. Confidence: **high** that there is no reliable accuracy gain on factual tasks, **medium** that role framing helps style and judgement tasks.
3. **Mechanism:** The prompt's claim that a named lineage "pulls in a whole region of training data" is a hypothesis. No source tested it. Confidence: **low**.
4. **Principle-first with reasons:** Anthropic's prompting guide supports giving the reason behind an instruction. It also supports consistent terminology and matching freedom to task fragility. These parts of the thesis have first-party support. Confidence: **medium to high**.
5. **Nothing found tests a full body shape** (identity, concepts, principles, moves, invariants) against a procedural body on Claude 5.5 models. The pilot paired evals (map #125) are the only way to get that evidence.

## Limits of this research

- **The Claude Doc "How to write great skills" was not read.** The Claude Docs connector returned `deny / access` for the artifact id `Vh5LUfaai4LLbf77Mzsgg7`, and `read_artifact` returned "not found". A fetch of the artifact's frame URL was blocked by the auto-mode check, so it was not retried by another route. The first-party substitute is Anthropic's published Skill authoring best practices and Prompting best practices (below). The Doc's own claims are not graded here. Someone with access should check it against this file.
- The studies below test one-line personas on question-answering and reasoning benchmarks, mostly on non-Claude or older models. None names `claude-sonnet-5-5` or `claude-haiku-5-5`. Transfer to Lucid skill bodies is an inference.
- Abstracts were read, not full papers. Where an abstract lacks a detail (model names, per-task numbers), this file says so.

## What the repo already holds

- **#104 (body shape by task type):** the body follows `metadata.task-type`. `judgment` skills state intent, then the reason behind each non-obvious rule, with numbered steps only where order matters. `mixed` skills use numbered steps for the ordered part and prose for the rest. `sequential` skills use numbered steps, each ending in a checkable "Done when …". Existing skills change only when next rewritten; no mass rewrite. Every skill says when it is finished. Not decided there: a `BODY-004` warning, Leading Words, an example of good output.
- **#100 (optimizers for skill text):** data, not the optimizer, is the limit. Most skills have about 2 quality cases and about 5 trigger cases, so a 40% hold-out is 2 cases and one flaky run flips a selection. A production study found one rewrite gets most of the gain (checked below). Add a leakage lint; keep a frozen final set.
- Consequence for this map: #104's task-type shapes are the procedural baseline. The prompt's single hybrid shape would replace all three. The pilots must therefore compare against the shape #104 prescribes for that skill, not against an arbitrary old body.

## Findings by claim

Grades: **High** = replicated or first-party and directly on point. **Medium** = one solid source, or several indirect ones. **Low** = hypothesis, single weak source, or extrapolated.

### A. Routing (does the skill fire, and fire correctly)

| # | Claim | Grade | Source |
|---|---|---|---|
| A1 | A description should say what the skill does and when to use it, in third person, with specific key terms. Vague descriptions fail. Claude picks from potentially 100+ skills by the description. | High | [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) |
| A2 | For tools, detailed descriptions are "by far the most important factor": what it does, when to use it **and when not to**, caveats. Anthropic suggests at least 3–4 sentences. This is the closest first-party analogue to skill routing. It points the opposite way from the prompt's 200–300 characters, though skills allow up to 1,024. | High (for tools), Medium (transfer to skills) | [Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools) |
| A3 | Wording alone moves selection. Editing only a tool's description, with no change in function, significantly shifts how often an LLM picks it. So description text is a real lever, and also an unstable one. | Medium | [Tool Preferences in Agentic LLMs are Unreliable, arXiv 2505.18135](https://arxiv.org/abs/2505.18135) (via search summary, abstract not opened) |
| A4 | A single LLM rewrite of a description, fed false-positive and false-negative cases, captures most of the achievable routing gain. Iteration budget, feedback mix and training-set size each moved F1 by under 0.5%. Generated descriptions reached 79.2% F1 against 79.4% for hand-tuned. 9 skills, 372 cases, one production system. | Medium | [arXiv 2606.30775](https://arxiv.org/abs/2606.30775) |
| A5 | Rewriting cannot fix two skills whose intended scopes truly overlap. A large train/validation gap signals an architecture problem. This bears on the prompt's "make siblings clearly different" step: that is a scope decision, not a style one. | Medium | arXiv 2606.30775 |
| A6 | An identity hook ("Socratic crucible") improves routing over a plain what-and-when description. | **Low: no source tests it** | none |

Reading: routing is about discriminating features. A compound noun can carry real discriminating features (`zero-context`, `first-principles`) or can displace the plain trigger words a user would type. The hook helps only in the first case. Anthropic's good examples all end with the user-facing triggers ("Use when working with PDF files or when the user mentions PDFs…"), which matches the prompt's "Use when …" clause. They are also very short on metaphor.

### B. Output quality (how well the work is done once loaded)

| # | Claim | Grade | Source |
|---|---|---|---|
| B1 | Setting a role in the system prompt "focuses Claude's behavior and tone". A single sentence makes a difference. | High (as a statement of Anthropic's guidance) | [Prompting best practices, "Give Claude a role"](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) |
| B2 | On objective factual tasks, personas give no or small negative effects. 4 model families, 2,410 questions, 162 roles. Effects of individual personas are largely random. Picking the best persona per question beats a fixed one only in hindsight; automatic selection is near random. The v1 abstract claimed the opposite and was reversed in later versions, so cite the latest. | High | [Zheng, Pei, Jurgens, arXiv 2311.10054](https://arxiv.org/abs/2311.10054), Findings of EMNLP 2024 |
| B3 | Expert personas improve alignment-type behaviour (safety, preference, style) and damage knowledge retrieval that depends on pretraining. All expert variants lowered MMLU accuracy (a press report quotes 68.0% against 71.6% for the base model; not verified in the paper). More detailed personas strengthen alignment behaviour. Effect depends on task type, prompt length and placement. | Medium (abstract plus secondary reports) | [Hu, Rostami, Thomason, arXiv 2603.18507](https://arxiv.org/abs/2603.18507) |
| B4 | Across 9 LLMs and 27 tasks, expert personas "usually lead to positive or non-significant" changes. Irrelevant persona details cause drops of almost 30 percentage points. Specialization and domain-relatedness help inconsistently. Mitigation strategies help only the largest models. | High | [Principled Personas, arXiv 2508.19764](https://arxiv.org/abs/2508.19764), EMNLP 2025 |
| B5 | Role-play prompting can improve zero-shot reasoning, beating "think step by step" on 12 benchmarks (ChatGPT: AQuA 53.5% to 63.8%, Last Letter 23.8% to 84.2%). Single named model, 2023. | Low for current models | [Kong et al., arXiv 2308.07702](https://arxiv.org/abs/2308.07702) |
| B6 | Role-play prompts "sometimes distract" and degraded reasoning on 7 of 12 datasets (named model: llama3). Poorly worded personas hurt. LLM-generated personas were more stable than hand-written ones. | Medium | [Persona is a Double-edged Sword, arXiv 2408.08631](https://arxiv.org/abs/2408.08631) |
| B7 | Giving the reason behind an instruction ("never use ellipses" vs. why) yields more targeted behaviour. | High (first-party guidance) | Prompting best practices, "Add context to improve performance" |
| B8 | Use one term per concept throughout a skill. Inconsistent synonyms hurt instruction following. This supports defining terms once and reusing them. | High (first-party guidance) | Skill authoring best practices, "Use consistent terminology" |
| B9 | Match freedom to fragility: high freedom (heuristics) where several approaches are valid and context decides; low freedom (exact steps, "do not modify the command") where the operation is fragile or a fixed sequence is required. This supports the prompt's split into principles for judgement and Invariants/Moves for constraints, and it supports #104's task-type shapes. | High (first-party guidance) | Skill authoring best practices, "Set appropriate degrees of freedom" |
| B10 | Named expert lineages and defined terms of art "steer" Claude into a tradition's methods. | **Low: hypothesis, untested** | none |
| B11 | A principle-first body beats a procedural body with checkable "Done when" steps on Claude 5.5 models. | **Unknown: untested** | none |

### C. Tension between the prompt and Anthropic's skill guidance

- **Concise:** Anthropic: "Claude is already very smart. Only add context Claude doesn't already have." Its example cuts an explanation of what a PDF is. The prompt's Concepts section defines terms such as "steelman", "triangulation" and "MECE", which Claude already knows. Each such definition costs tokens and is not "context Claude doesn't have". Defining a term is justified when the skill gives it a **local, narrower meaning** (a Lucid Leading Word, a file type, a Verdict), not when it restates a textbook term. Grade of this reading: **Medium** (first-party principle, applied by inference).
- **Length:** Anthropic: body under 500 lines. The prompt: 40–120 lines, same length or shorter. Compatible.
- **Model spread:** Anthropic says to test on Haiku, Sonnet and Opus, and that "what works perfectly for Opus might need more detail for Haiku". Abstract principles ask the model to infer; a small model may need the steps. Grade: **Medium** that principle-first is riskier on Haiku. This is exactly what the map's two-model pilot measures.
- **Prompt intensity:** Anthropic notes newer models are more responsive to the system prompt and may overtrigger on aggressive language ("CRITICAL: You MUST…"); use "Use this tool when…" instead. Verbatim "never/always" Invariants are fine; adding shouting or stacked identity language is not. Grade: **Medium** (stated for Opus 4.5/4.6, applied by inference to 5.5).
- **Description length for skills:** Hard maximum is 1,024 characters. The 200–300 character target is a style choice, not an Anthropic rule. Anthropic's own tool advice leans longer.

## Conditions under which role framing hurts

Each is graded for the strength of its evidence.

1. **Factual or knowledge-retrieval tasks.** Persona prompts give no gain or a small loss (B2, B3). **High.** Lucid's `inquiry` and `language` Domains, and any skill whose output is checked against facts, fall here.
2. **Irrelevant or over-specified persona detail.** Drops of nearly 30 points (B4). **High.** Applies to ornamental lineage lists that do not bear on the task.
3. **Poorly defined or distracting personas on reasoning tasks.** 7 of 12 datasets worse on llama3 (B6). **Medium.**
4. **Weaker models.** Mitigations helped only the largest models (B4). Persona sensitivity depends on training (B3, secondary report). **Medium** that Haiku-class models gain less or lose more.
5. **Identity replacing trigger vocabulary in descriptions.** Wording shifts selection independent of function (A3), and scope overlap is not fixed by wording (A5). A metaphor that removes the plain words users type can lower recall. **Low–Medium (inference).**
6. **Mixed or competing metaphors.** The prompt already bans these; no study measures the effect. **Low.**
7. **Fragile or fixed-order operations.** Anthropic assigns these low freedom: exact commands, no latitude (B9). Identity prose in front of an Invariant adds no protection and may dilute it. **Medium.**
8. **Token cost.** Every body token competes with the conversation (A1 source: "context window is a public good"). Concept glossaries of well-known terms add cost without new information. **Medium.**
9. **Evaluation bias.** Graders that favour each skill's current format can mask or fake a gain (map #125, "Eval interplay"). **Not a literature finding; a repo risk.**

## Verdict on the prompt's thesis

| Part of the thesis | Verdict | Grade |
|---|---|---|
| Descriptions: what it does plus a "Use when …" clause, third person, no fluff | Supported | High |
| Descriptions: identity hook first improves routing | Unsupported, untested | Low |
| Descriptions: 200–300 chars | Neither supported nor refuted; Anthropic's tool guidance favours more detail | Low |
| Siblings made clearly different | Supported; routing failures come from overlap, and wording cannot fix real overlap | Medium |
| Role identity improves factual accuracy | Refuted for objective tasks | High |
| Role identity improves tone, style, judgement framing | Supported by Anthropic guidance and by alignment-task results | Medium |
| Named expert lineages pull in expert methods | Hypothesis; no test | Low |
| Define terms once and reuse them | Supported when the term has a local meaning; wasteful when it restates common knowledge | Medium–High |
| Principles with reasons beat bare commands | Supported | High |
| Procedure only where required; invariants verbatim | Supported (degrees of freedom) | High |
| Principle-first body beats "Done when" steps | Untested; likely depends on task type and model size, consistent with #104 | Unknown |

## Implications for the map

1. **Do not decide the description rule on the hook alone.** Pilot descriptions should be tested for routing against the current description on the existing trigger cases plus near-miss siblings. Keep the plain trigger words inside the new description.
2. **Split the pilot claim in two.** Measure routing and output quality separately. Measure quality per task type (`judgment`, `mixed`, `sequential`) so #104's finding can be confirmed or reversed.
3. **Include at least one fact-heavy skill** among the pilots, to check for the accuracy loss that B2–B3 predict, and one `sequential` skill with fixed-order Invariants.
4. **Report Haiku and Sonnet separately.** The literature suggests the smaller model is the one more likely to regress.
5. **Add a no-identity control:** the new body with the Identity section removed. Without it, a gain cannot be attributed to the framing rather than to the added principles, reasons and clean structure, which have independent first-party support (B7–B9).
6. **Treat Concepts as local vocabulary.** Define only terms with a meaning specific to the skill or to Lucid's Glossary; this also fits the Leading Word and GLOS-002 questions on the map.
7. **Keep emphasis flat.** Do not stack capitals or identity language in front of Invariants.
8. **Guard the grader.** A grader written against the old format will favour it. Use graders on outcomes, not on section names.

## Sources

First-party (Anthropic):
- [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) (sections: Add context to improve performance, Give Claude a role, tool-use overtriggering note)
- [Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools) (best practices for tool descriptions)

Peer-reviewed or arXiv (abstract pages only):
- Zheng, Pei, Jurgens. [arXiv 2311.10054](https://arxiv.org/abs/2311.10054). "When 'A Helpful Assistant' Is Not Really Helpful." Findings of EMNLP 2024. Use the latest version; v1 reached the opposite conclusion.
- Hu, Rostami, Thomason. [arXiv 2603.18507](https://arxiv.org/abs/2603.18507). "Expert Personas Improve LLM Alignment but Damage Accuracy" (2026).
- de Araujo, Röttger, Hovy, Roth. [arXiv 2508.19764](https://arxiv.org/abs/2508.19764). "Principled Personas." EMNLP 2025.
- Kong et al. [arXiv 2308.07702](https://arxiv.org/abs/2308.07702). "Better Zero-Shot Reasoning with Role-Play Prompting."
- Kim, Yang, Jung. [arXiv 2408.08631](https://arxiv.org/abs/2408.08631). "Persona is a Double-edged Sword."
- [arXiv 2606.30775](https://arxiv.org/abs/2606.30775). "A Single Rewrite Suffices" (production skill description optimization). Preprint; read the abstract only.
- [arXiv 2505.18135](https://arxiv.org/abs/2505.18135). "Tool Preferences in Agentic LLMs are Unreliable." Seen through a search summary only.

Repo: issues #104 and #100 resolution comments; map #125 Notes.

## Open questions

- What does the Claude Doc "How to write great skills" say about identity framing and description shape? Not read (see Limits).
- Do the persona effects measured on older and open models hold for `claude-sonnet-5-5` and `claude-haiku-5-5`? No published test found.
- Does a named lineage change behaviour beyond what the same principles stated without the lineage would? Needs the no-identity control (Implication 5).
