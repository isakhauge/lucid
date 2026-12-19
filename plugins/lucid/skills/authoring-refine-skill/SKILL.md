---
name: authoring-refine-skill
description: Refines a skill from a report or feedback. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a revised skill whose Verdict does not regress
  version: 0.3.0
  status: active
  requires: lucid:language
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill in `plugins/lucid/skills/`, and a check report, an Improvement Proposal or the user's feedback; or an imported skill with `status: migrating`, from `harness import`.

1. Find the skill folder. If there is no such folder, its `metadata.status` is `scoped`, or the input asks to split, merge or remove skills, say so and stop: the Front Door routes the request. Done when the skill has a body and the input asks for fixes, or the skill is `migrating`.
2. Make the fix list. Take the fix order from a check report, the Finding and its fix from an Improvement Proposal, or each point of the user's feedback. If the input names no fix, run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`) and use its findings. Done when each fix has a target file and a rule ID, a failed case or a feedback point.
3. Note the Baseline. Run the Harness MCP tool `skills-harness:eval` with `<name> --static` (or `bun run harness eval <name> --static`), and read `evals/baseline.json` if it exists. Keep that file as it is: only `harness release` records a Baseline. Done when you know the static result and the judged mean, or that there is no Baseline.
4. Bring a `migrating` skill into the Skill Domain; skip this step for any other status. Make it an Internal Skill: set `user-invocable: false`, drop `disable-model-invocation`, and write its description per `FM-009`, a what-clause that starts with the name's verb (`NAME-004`), then "Internal to lucid:<sd>." Keep the what-clause near 45 characters: `SIZE-005` fails when all descriptions together pass 5,000 characters. Add its row to its Front Door's routing table with `lucid:<name>` as the skill to Delegate to, and add `lucid:<name>` to the Front Door's `metadata.requires`. Add at least three trigger cases to the Front Door's `evals/trigger/` that must Delegate to it, and its own `evals/trigger/direct-request/` case, in the form the Front Door's other cases use. Done when the skill has the Internal Skill form, a row and its trigger cases.
5. Make the fixes in order. For each rule ID, read its statement with the Harness MCP tool `skills-harness:standard_rule` (or `bun run harness standard rule <ID>`). Keep the deliverable, the name, the invocation mode, each required input and the Output Register: changing one is a MAJOR change. A `migrating` skill has not shipped, so step 4 may change its invocation mode. If a fix needs a MAJOR change, say so and stop: the Front Door routes the request. Done when each fix is made, or explained to the user.
6. Delegate each new term that two or more skills use to `lucid:language`, which settles its meaning, checks it for conflicts and writes the entry to `GLOSSARY.md` in the same change. Done when every term that two or more skills use is in the Glossary.
7. If the skill is a Front Door or its description changed, run `bun run harness catalog`, which rewrites the Front Door catalog that `FD-003` checks. Done when it reports the catalog written, or neither applies.
8. If `metadata.status` is `migrating`, set it to `active`, so that the next step lints it by the full Standard: the body and size rules only warn while a skill is migrating. Keep `metadata.version` as it is: `harness release` sets it. Done when the status is right.
9. Run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`). If errors are left on a skill that was `migrating`, set it back to `migrating`. Done when it reports no errors and each warning is fixed or explained to the user, or the skill is `migrating` again with its errors listed for the user.
10. Measure the Verdict. Run `skills-harness:eval` with `<name> --estimate` (or `bun run harness eval <name> --estimate`), which costs nothing, show the user the agent runs and the cap, and ask whether to run the paid Evals. If the user says yes, run `skills-harness:eval` with `<name>` (or `bun run harness eval <name>`) and read the Verdict. If the Verdict is `confirmed`, find the fix that caused the drop, change it, and run this step again. Done when the Verdict is `no regression` or `inconclusive`, or the user said no.
11. Report the fixes you made, the lint result, the Verdict (or that the Evals did not run), and any fix that is left. Write the report in full sentences. Done when the user has the report.
