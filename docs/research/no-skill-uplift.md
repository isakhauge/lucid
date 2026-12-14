# No-skill uplift: does each skill beat no skill at all?

Date: 2026-12-14. Ticket: [Task: measure no-skill uplift across the Collection on Sonnet and Haiku](https://github.com/isakhauge/skills/issues/101). Spend: $10.58 of the map's $20 budget, $1.07 of it on a refused first run.

## Result

Nine of the ten skills that were measured beat no skill on both models. `planning-weigh-options` is the exception: on Sonnet it scores lower than no skill. The numbers are inflated, because the graders check each skill's own output shape, so read them as an upper bound.

## Method

- **Skills:** 10 worker skills, 2 quality cases each, 3 runs for each case and arm. The judge is `claude-opus-5-5`, as today. The script and raw summaries are in [no-skill-uplift/](no-skill-uplift/).
- **With-skill arm:** the case prompts unchanged, starting with `/isakhauge-skills:<skill>`.
- **No-skill arm:** the same prompts with the slash command replaced by a plain request, such as "Critique this idea:". The plugin stays loaded, but all its skills set `disable-model-invocation: true`, so the model cannot see them.
- **Left out:** the Front Doors, because they only route. Every case tagged `repo` (all of `authoring`, `inquiry-explore-codebase`, `language-define-term`, `language-name-concept` and `planning-record-decision`). Also `inquiry-diagnose-bug` and `planning-chart-map`, whose cases grant `Bash`, which Windows refuses to run without a sandbox. That refusal cost the first run $1.07.
- **Skill version:** the committed skills on `main` at `6c47017`, without the uncommitted pilot body of `thinking-critique-idea`.

## Mean score by skill

| Skill | Sonnet with | Sonnet without | Sonnet Δ | Haiku with | Haiku without | Haiku Δ |
|---|---|---|---|---|---|---|
| thinking-premortem-plan | 1.00 | 0.08 | +0.92 | 1.00 | 0.17 | +0.83 |
| inquiry-research-question | 1.00 | 0.42 | +0.58 | 1.00 | 0.75 | +0.25 |
| planning-slice-plan | 0.92 | 0.33 | +0.58 | 0.75 | 0.33 | +0.42 |
| thinking-critique-idea | 0.75 | 0.25 | +0.50 | 0.92 | 0.25 | +0.67 |
| thinking-explain-concept | 0.50 | 0.00 | +0.50 | 0.50 | 0.00 | +0.50 |
| thinking-decompose-problem | 0.92 | 0.50 | +0.42 | 1.00 | 0.67 | +0.33 |
| language-simplify-prose | 0.83 | 0.50 | +0.33 | 0.75 | 0.50 | +0.25 |
| language-compress-prose | 1.00 | 0.75 | +0.25 | 0.83 | 0.75 | +0.08 |
| inquiry-grill-plan | 0.58 | 0.50 | +0.08 | 0.83 | 0.50 | +0.33 |
| planning-weigh-options | 0.33 | 0.58 | **−0.25** | 0.58 | 0.50 | +0.08 |

Cost per model, both arms: Sonnet $6.76, Haiku $2.75. Haiku with a skill matched or beat Sonnet without one on all 10 skills.

## Cases by result pattern (Sonnet, then Haiku, by majority of 3 runs)

| Pattern | Cases |
|---|---|
| Passes in both arms: does not tell the arms apart | `language-compress-prose/keeps-code` (both models), `thinking-decompose-problem/fact-or-convention` (both), `inquiry-research-question/cites-opened` (Haiku) |
| Fails in both arms: the case or its grader is broken | `thinking-explain-concept/term-order` (0/0 on both models), `inquiry-grill-plan/uses-material` (both), `language-simplify-prose/explains-terms` (both), `planning-weigh-options/next-skill` (Sonnet), `thinking-critique-idea/checked-assumptions` (Sonnet), `planning-weigh-options/must-have` (Haiku) |
| Passes only with the skill: the skill's value | 12 on Sonnet, 13 on Haiku, among them `steelman`, `no-goal`, `no-reader`, `coverage` and `dependencies` |
| Passes only without the skill: the skill does harm | `planning-weigh-options/must-have` on Sonnet: 0.17 with the skill against 0.67 without it |

## Limits

- **The graders favor the skill.** Many check the skill's own output shape, for example a steelman section or "does not ask for a goal". A no-skill reply can be good and still fail. So Δ mixes real uplift with format conformance: an encoded preference, not a gain in capability.
- **The sample is small.** 2 cases per skill and 3 runs each. The evals research puts the smallest change that 20–50 cases can detect at about 20 percentage points. Read the table as a tripwire, not proof.
- **Coverage is partial.** 17 of 27 skills have no measurement: the authoring Domain, the `repo` cases and the `Bash` cases.
- **One plain request per skill.** The wording of the no-skill request was chosen once, by the author, and was not tested in other forms.
