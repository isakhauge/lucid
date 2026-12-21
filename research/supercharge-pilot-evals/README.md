# Paired eval of the supercharge pilots

Logs for [Task: paired eval of the pilots against their current versions](https://github.com/isakhauge/lucid/issues/132). This branch is never merged.

## Arms

| Arm | Source | What differs |
|---|---|---|
| current | `02e296b`, the merge base of `prototype/supercharge-pilots` | the skills before the rewrite |
| pilot | `prototype/supercharge-pilots` at the SIZE-005 raise | the pilot rewrites |
| noid | this branch's first commit | the pilot with each body's `## Identity` section removed; descriptions unchanged |

Pilots: `thinking`, `thinking-critique-idea`, `language-compress-prose`. Every arm ran the same cases: 23 trigger cases and 8 quality cases.

## Method

- K=3 runs per case, `--concurrency 4`, Opus 5.5 judge (`harness/config.json`).
- Routing (trigger) cases ran on Haiku 5.5 only, for current and pilot. Quality cases ran on Haiku 5.5 and Sonnet 5.5 for all three arms.
- Case score is the mean run score over the K runs (decision #102). Delta is the mean of the per-case paired differences. The 95% interval comes from 10,000 bootstrap resamples by case (`analyze.py`).
- Each run had its own `--cap`, and the script stopped before the total could pass $20 (`run.sh`).

## Results

`analysis.txt` holds the full output, with every case that changed.

| Comparison | Model | Kind | Delta | 95% interval |
|---|---|---|---|---|
| pilot minus current | Haiku | trigger (21 cases) | +0.021 | +0.000, +0.048 |
| pilot minus current | Haiku | quality (8) | +0.042 | −0.042, +0.146 |
| pilot minus current | Sonnet | quality (8) | −0.083 | −0.208, +0.000 |
| pilot minus noid | Haiku | quality (8) | −0.021 | −0.063, +0.000 |
| pilot minus noid | Sonnet | quality (8) | −0.063 | −0.146, +0.000 |

By skill:

- `thinking`: routing improved (+0.022 on 20 cases: `critique-ai-support`, `decompose-onboarding` and `decompose-slow-checkout` went up). Quality was +0.167 on Haiku (`two-rows`) and level on Sonnet.
- `thinking-critique-idea`: +0.056 on Haiku (`steelman`) and level on Sonnet.
- `language-compress-prose`: down on both models. On Haiku it fell −0.056 (`all-facts`). On Sonnet it fell −0.222 (`all-facts` and `claim-strength`, each 1.00 to 0.67). The failures are split judge votes (FAIL PASS FAIL). The no-Identity arm scored higher (0.944 against the pilot's 0.778 on Sonnet).
- Identity: removing the section never lowered a score. It cost the compress pilot on both models and made no difference elsewhere.

## Caveats

- Both trigger runs stopped at their caps: 21 of 23 cases ran, 62 and 61 of 69 runs. The comparison uses the cases both arms share.
- With 2–3 quality cases per skill, every interval except routing reaches zero. No delta here is clearly real.
- Graders carry no Task or Format tag yet, so scores count every grader.
- The step-up from K=3 to K=5 for mixed cases (decision #102) is not built yet, so this run used a fixed K=3.
- The transcripts (`tracePath`) were deleted with the eval temp dirs, so the failing compress replies cannot be read.

## Cost

$11.50 spent of the $20 map budget, against the approved worst case of $17.12. `run.log` has each invocation's figure.
