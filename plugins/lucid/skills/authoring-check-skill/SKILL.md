---
name: authoring-check-skill
description: Checks a skill against the Skill Standard. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: "a check report: Linter findings, the Verdict against the Baseline, and the fix order"
  version: 0.3.0
  status: active
---
This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.

Input: the name of a skill in `plugins/lucid/skills/`.

This skill reads and runs checks only. Keep every file of the skill as it is, and put each fix in the report instead.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Find the skill folder `plugins/lucid/skills/<name>/`. If there is no such folder, or its `metadata.status` is `scoped`, say so and stop: the Front Door routes the request. Done when the skill has a body to check.
2. Run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`). Keep each finding with its rule ID, file, severity and message. Done when you have the full list of findings.
3. Run the Harness MCP tool `skills-harness:eval` with `<name> --static` (or `bun run harness eval <name> --static`). Note the static Baseline result: `match`, `mismatch`, `stale` or `none`. Done when you have the result.
4. If the lint has one or more errors, skip the paid Evals and go to step 7. Tell the user that paid Evals run only on a clean lint. Done when the lint has no errors, or the user knows why the Evals did not run.
5. Run `skills-harness:eval` with `<name> --estimate` (or `bun run harness eval <name> --estimate`), which costs nothing. Show the user the agent runs and the cap from its output, and ask whether to run the paid Evals. Done when the user has said yes or no.
6. If the user said yes, run `skills-harness:eval` with `<name> --paid` (or `bun run harness eval <name>`). Read the Verdict for the skill: `no regression`, `inconclusive`, `confirmed` or `no baseline`. If the run stopped at the cap, say that the results are partial. If the user said no, record that the Evals did not run. Done when you have the Verdict, or the reason there is none.
7. Put the fixes in order. Lint errors come first, then a `confirmed` regression and each failed case, then the warnings, then an `inconclusive` Verdict. For each rule ID, read its statement with the Harness MCP tool `skills-harness:standard_rule` (or `bun run harness standard rule <ID>`) and give the fix it asks for. Done when each finding has one fix in the order.
8. Report in three parts: the Linter findings, the Verdict against the Baseline, and the fix order. `no regression` means only that no drop was seen. It is not a gain, also when the mean rose: word it as "no drop was seen". Write the report in full sentences. Done when the user has the report.
