# PROTOTYPE — supercharge pilots (throwaway, never merged)

Pilots for "Prototype: rewrite 2–3 pilot skills in the new shape" (isakhauge/lucid#131), on map "Supercharge Skills" (#125). Based on `docs/glossary-domain-hooks` (PR #135), so the Identity Hook Glossary entries are present.

| Pilot | Kind | Task Type | Domain hook |
|---|---|---|---|
| `thinking` | Front Door (slim body) | judgment | reasoning multitool |
| `thinking-critique-idea` | Internal Skill | judgment | reasoning multitool (role: critique blade) |
| `language-compress-prose` | Internal Skill | sequential | lexicographer-editor (role: cutting desk) |

## Description table

| skill | old | new | chars | notes |
|---|---|---|---|---|
| thinking | Reasons things through. Use when the user asks whether an idea is good or how a plan could go wrong, or wants a problem decomposed into first principles. | Reasoning multitool that fits the right mental model to the problem, adversarial critique, pre-mortem or first-principles decomposition, and yields insight no one has to act on. Use when an idea needs stress-testing, a plan needs a pre-mortem, or a problem needs breaking down to first principles. | 153 → 297 | `Use when` at char 186. First draft ("Use when asked … could fail …") tripped COLL-001 with inquiry on "asked" and "fail"; reworded instead of adding Not-for (which would pass 300). |
| thinking-critique-idea | Critiques an idea. Internal to lucid:thinking. | unchanged | 46 | FM-009 kept. |
| language-compress-prose | Compresses prose with no fact lost. Internal to lucid:language. | unchanged | 63 | FM-009 kept. |

## Size

| skill | body lines | ~tokens (chars/4) | growth |
|---|---|---|---|
| thinking | 14 → 37 | 435 → 706 | 1.62× |
| thinking-critique-idea | 14 → 67 | 497 → ~1,100 | ~2.2× |
| language-compress-prose | 8 → 53 | 298 → ~830 | ~2.8× |

All three exceed the 1.25× guidance. The old bodies are thin procedure, so the "too thin to steer" exception applies to each, which makes the exception the rule for this Plugin.

## Invariant checklists

Every link, path and backticked name of each old body survives (scripted check: none lost).

### thinking

| Original constraint | Now in |
|---|---|
| "routes each request … composes its result. It does no reasoning itself." | Invariants (verbatim), Identity |
| Routing table, three rows, verbatim | Moves |
| Question rule sentence + `references/questions.md` link | Invariants (verbatim) |
| Steps 1–3 (Match, Delegate, Compose) with Done when | Moves (verbatim) |
| "Load no skill before they answer." | Moves step 1 |

### thinking-critique-idea

| Original constraint | Now in |
|---|---|
| Input line | Moves (verbatim) |
| Step 1 check and stop (unclear intent, plan-failure, choice) | Moves input check (verbatim) |
| Step 2 restate in two sentences | Moves: Restate |
| Step 3 assumptions, three marks, evidence clause | Moves: Surface; "≥3 or say why" → Invariants |
| Step 4 quote, one-line reason, substitution test, rank | Moves: Attack; "1–5, each with quote" → Invariants |
| "One sharp point is a full result, so add none to reach a number." | Invariants (verbatim), Principles |
| Step 5 counter-argument, one paragraph | Moves: Steelman; one paragraph → Invariants |
| Step 6 report + test/repair | Moves: Report, Definition of done |
| "Do not rewrite the idea, and do not decide for the user." | Invariants (verbatim) |
| Step order | One line in Moves: Restate first, Report last, Surface before Attack |

Cut: per-step "Done when" lines, as `judgment` takes a toolkit. Their content moved to Invariants and Definition of done.

### language-compress-prose

| Original constraint | Now in |
|---|---|
| Input line | Moves (verbatim) |
| Steps 1–5 with Done when | Moves (verbatim) |
| `references/compression.md` link | Moves step 2, Invariants |
| "If the input was a file, rewrite that file. Otherwise reply…" | Invariants (verbatim) |
| Trailing line format "facts kept: N of N" | Invariants (verbatim) |

Nothing cut.

## Findings for the spec

1. **Boundaries cannot name siblings.** The decided rule ("Cross-Domain siblings are named as `lucid:<sd>`") clashes with three Linter rules: DL-002 (a Domain may not reference a higher Layer: thinking is Layer 3, planning Layer 4), DL-003 (a bare sibling name is an error) and REQ-003 (a `lucid:` name must be in `metadata.requires`, which means Delegation). The pilots describe the neighbour by its job instead. The spec must either keep that, or exempt the Boundaries section from DL-002 and REQ-003.
2. **GLOS-002 fires on the hook in an Internal Skill.** A Domain entry's `Its Identity Hook is _x_.` does not make `x` a Glossary term, so italicising the hook in both the Front Door and an Internal Skill is an error. The pilot italicises it only in the Front Door. The spec must choose: hooks become their own Glossary terms, the Linter reads Domain entries' hooks, or Internal Skills write the hook plain.
3. **The collision rule is tripped by trigger wording**, not only by scope. `Use when asked` shares "asked" with inquiry. Rewording beat the Not-for sentence, which would push past 300 characters.
4. **SIZE-005 goes over at the first Front Door**: 5,125 of 5,000. The 6,000 cap from "Grilling: decide the Front Door description rule" is needed before any rollout batch.
5. **Growth is 1.6×–2.8×**, against the 1.25× guidance. Either the guidance is dropped, or the template's optional sections (Terms, Principles, Failure modes) are held to a budget.
6. **Front Door slim body adds little.** Moves and Invariants stay verbatim; Identity, North star, Definition of done and Boundaries are new but short. SIZE-006 holds (~706 tokens).
7. **BODY-004 does not exist yet**, so section order is unchecked on this branch.
