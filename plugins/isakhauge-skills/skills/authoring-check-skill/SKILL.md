---
name: authoring-check-skill
description: Checks a skill against the Skill Standard and its Evals, and reports the findings, the Verdict and the fix order.
disable-model-invocation: true
argument-hint: "[skill name]"
metadata:
  domain: authoring
  task-type: mixed
  deliverable: "a check report: Linter findings, the Verdict against the Baseline, and the fix order"
  version: 0.1.0
  status: active
  requires: isakhauge-skills:authoring-refine-skill
---
This skill works in the isakhauge/skills repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill in `plugins/isakhauge-skills/skills/`.

This skill reads and runs checks only. Keep every file of the skill as it is, and put each fix in the report instead.

1. Find the skill folder `plugins/isakhauge-skills/skills/<name>/`. If there is no such folder, tell the user to run `authoring-scope-skill` and stop. If its `metadata.status` is `scoped`, tell the user to run `authoring-draft-skill` and stop. Done when the skill has a body to check.
2. Run the Harness MCP tool `lint` with the skill's name (`bun run harness lint <name>` from a shell). Keep each finding with its rule ID, file, severity and message. Done when you have the full list of findings.
3. Run the Harness MCP tool `eval` with `<name> --static` (`bun run harness eval <name> --static`). Note the static Baseline result: `match`, `mismatch`, `stale` or `none`. Done when you have the result.
4. If the lint has one or more errors, skip the paid Evals and go to step 7. Tell the user that paid Evals run only on a clean lint. Done when the lint has no errors, or the user knows why the Evals did not run.
5. Run `eval` with `<name> --estimate`, which costs nothing. Show the user the agent runs and the cap from its output, and ask whether to run the paid Evals. Done when the user has said yes or no.
6. If the user said yes, run `eval` with `<name>` (`bun run harness eval <name>`). Read the Verdict for the skill: `no regression`, `inconclusive`, `confirmed` or `no baseline`. If the run stopped at the cap, say that the results are partial. If the user said no, record that the Evals did not run. Done when you have the Verdict, or the reason there is none.
7. Put the fixes in order. Lint errors come first, then a `confirmed` regression and each failed case, then the warnings, then an `inconclusive` Verdict. For each rule ID, read its statement with the Harness MCP tool `standard_rule` and give the fix it asks for. Done when each finding has one fix in the order.
8. Report in three parts: the Linter findings, the Verdict against the Baseline, and the fix order. Write the report in full sentences. End by naming the next skill: `isakhauge-skills:authoring-refine-skill`, which makes the fixes. Done when the user has the report.
