---
status: done
updated: 2026-12-19
next: nothing, it is done; Expedition stays out of the Release
blocked-by: 21
---
# 22: Expedition is compared blind with field research

The plan is in `../plan.md`, and the evidence is in `../research-lucid-domains-findings.md`.

## What changes

Nothing changes for users, except that Expedition may be released or not. Both `expedition` and `inquiry-research-field` work on the same three topics at an equal token budget. The user picks the topics, and judges the results without knowing which is which. Expedition ships only when it wins at least two.

## Done when

The result names the topics, the tokens that each run used, the user's three choices and the verdict. If Expedition loses, it stays out of the Release, and the result says what the user missed.

## How to verify

Show the user an estimate of the cost, and start the runs only after a yes. Remove names and typical headings from the results before the user sees them.

Checkout: current

## Result

Verdict: Expedition won 1 of 3, so it stays out of the Release.

- Topics: Skill evals; Prompt styles (steering vs specific how-to); GUID primary key partitioning.
- Budget: 100k tokens per run, set by the run's own estimate. Runs were non-interactive: Expedition took the recommended candidate each leg, and field research auto-confirmed its picks.
- Tokens used (subagent totals), Expedition / field research: Skill evals 70,259 / 70,597; Prompt styles 78,417 / 73,594; GUID partitioning 80,988 / 82,452.
- Blind choices of the user: Skill evals B = field research; Prompt styles B = Expedition; GUID partitioning B = field research.
- Blinding: names, headings and the band/support/access marks were removed, so the marks of field research were not judged.
- What the user missed in Expedition: not stated by the user; ask if the reason matters.
