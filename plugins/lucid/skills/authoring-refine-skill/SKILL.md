---
name: authoring-refine-skill
description: Refines a skill from a report or feedback. Only loaded when Delegated by lucid:authoring; not for direct use.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a revised skill whose Verdict does not regress
  version: 0.1.0
  status: active
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill in `plugins/lucid/skills/`, and a check report, an Improvement Proposal or the user's feedback.

1. Find the skill folder. If there is no such folder, its `metadata.status` is `scoped`, or the input asks to split, merge or remove skills, say so and stop: the Front Door routes the request. Done when the skill has a body and the input asks for fixes.
2. Make the fix list. Take the fix order from a check report, the Finding and its fix from an Improvement Proposal, or each point of the user's feedback. If the input names no fix, run the Harness MCP tool `skills-harness:lint` with the skill's name and use its findings. Done when each fix has a target file and a rule ID, a failed case or a feedback point.
3. Note the Baseline. Run the Harness MCP tool `skills-harness:eval` with `<name> --static`, and read `evals/baseline.json` if it exists. Keep that file as it is: only `harness release` records a Baseline. Done when you know the static result and the judged mean, or that there is no Baseline.
4. Make the fixes in order. For each rule ID, read its statement with the Harness MCP tool `skills-harness:standard_rule`. Keep the deliverable, the name, the kind (Front Door or Internal Skill) and the required inputs. If a fix needs to change one of them, stop and tell the user that it is a MAJOR change, which needs a reshape or a new skill. Done when each fix is made, or explained to the user.
5. Add each new term to `GLOSSARY.md` in the same change, in its `**Term**:` and `_Avoid_:` form. Done when every term that two or more skills use is in the Glossary.
6. If `metadata.status` is `migrating`, set it to `active` once the lint is clean. Keep `metadata.version` as it is: `harness release` sets it. Done when the status is right.
7. Run the Harness MCP tool `skills-harness:lint` with the skill's name (`bun run harness lint <name>` from a shell). Done when it reports no errors, and each warning is fixed or explained to the user.
8. Measure the Verdict. Run `skills-harness:eval` with `<name> --estimate`, which costs nothing, show the user the agent runs and the cap, and ask whether to run the paid Evals. If the user says yes, run `skills-harness:eval` with `<name>` and read the Verdict. If the Verdict is `confirmed`, find the fix that caused the drop, change it, and run this step again. Done when the Verdict is `no regression` or `inconclusive`, or the user said no.
9. Report the fixes you made, the lint result, the Verdict (or that the Evals did not run), and any fix that is left. Write the report in full sentences. Done when the user has the report.
