# Skills name where work goes to a subagent, and only where delegation is measured to win

Partly superseded by [ADR 0030](0030-work-is-built-in-small-pieces-with-one-review-each.md): each ticket of a set has a worktree and a subagent of its own, and a fresh subagent does the final check.

Amended on 2026-12-28: a fourth case, a whole stage of an expedition, for which no win is measured. See [the amendment](#amendment-of-2026-12-28-a-stage-of-an-expedition).

Lucid set out to spend only the tokens each task needs, and a subagent on a cheaper model looked like the main lever. The measurements did not bear that out. Anthropic measured delegation to win only on work larger than one context window or with a long cost tail, and in Lucid's own transcripts only Eval work fits: its main-thread loop is 49.8% of in-repo cost, with a median context of 148k and a p90/median cost ratio of 3.8. Everything else is one dependent chain or fits one context. So a Skill hands work to a subagent only in three cases. The first is independent parts, such as the bands of a field study or the areas of a survey. The second is a mechanical loop whose context would bloat the thread, as in Eval work. The third is a judgment that must stay apart from another, as with the two axes of a review. All other work stays in the main thread, including questions to the user, decisions, and the re-check of numbers that change a decision. The Skill text names each point where work goes to a subagent. The agent does not choose at run time; it only works inline when the platform has no subagent. A Skill loading another Skill is still Delegation ([ADR 0007](0007-front-doors-delegate-to-internal-skills.md)); starting a subagent is not.

## Considered Options

- **A subagent for every step that needs only its input and asks nothing midway**: rejected. Such steps carry about 5.7% of main-thread cost, so the saving is small, and every handoff is a place to misread a result: a summary once read a cost-ceiling skip as a fail.
- **The agent decides per task, from a rule in a Shared File**: rejected. It would reach work outside Skills, but it is harder to test with Evals and less predictable.
- **A fresh subagent for each ticket that `building-implement-change` builds from the main thread**: rejected. It is one dependent chain, and a subagent would lose what the conversation settled but did not save. Only `building-deliver-tickets` hands tickets to subagents, each in its own worktree.

## Consequences

- The subagents that exist stay: `inquiry-research-field` per band and per set of sources, `building-survey-architecture` per area, `building-inspect-changes` per axis, `building-deliver-tickets` per ticket in a worktree.
- Eval work's main-thread loop moves to a subagent. How it runs, on which model, and how it hands its result back are decided apart.
- The rule cannot reach turns where no Skill runs. In the measured sessions these carry 78% of main-thread cost, so their cost needs other levers, such as session settings.
- A Skill that starts a subagent says so in its text, so an Eval can check that it does.
- The role of a subagent that does a Skill's work has no Glossary term yet. "Eval Runner" is taken by the Harness.
- Reversing this means editing each Skill that names a delegation point.

## Amendment of 2026-12-28: a stage of an expedition

A Skill also hands work to a subagent in a fourth case: a whole stage of an `expedition`. An expedition has as many stages as the user wants, and each one adds its sources, tool output and reasoning, so over many stages it outgrows one context window. A single stage can fit one context, so the first three cases do not cover it. So each stage runs in a fresh subagent, on the model of the session. The main conversation keeps the short result of each stage, all questions to the user and the closing report.

This is one dependent chain, for which the text above rejects a subagent, because it would lose what the conversation settled but did not save. Here the log of the expedition holds what one stage hands to the next, and the brief carries the decisions of the user that bind the stage.

- **The aim is a small main conversation.** Whether this saves tokens is not measured. It can cost more, because each stage agent loads its skills and searches the log again.
- **The risk is a misread summary**, as in the cost-ceiling case above. So before the reply, the main conversation opens the passage behind each finding that decides the recommendation, and corrects the log if the finding does not hold. A misread finding that decides nothing can still get through.
- The stage agent cannot ask the user. It gives its question back, and the main conversation asks.
- Without a subagent, the stage runs in the main conversation, as before. A stage that stopped halfway goes on from the log.
- The stage agent can start subagents of its own. By default, Claude Code allows three layers below the main conversation, and a stage uses the first.
- No other Skill Domain changes.
