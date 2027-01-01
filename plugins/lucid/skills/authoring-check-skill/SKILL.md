---
name: authoring-check-skill
description: Checks a skill. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: "a check report: Linter findings, the Verdict against the Baseline, and the fix order"
  version: 0.11.0
  status: active
  requires: lucid:git lucid:workspace
---
## North star

The user knows where a skill falls short of the Standard and whether its behavior dropped against its Baseline, with each fix in the order to make it, and the skill is left as it was.

## Moves

Input: the name of a skill in `plugins/lucid/skills/`.

1. Find the skill folder `plugins/lucid/skills/<name>/`. If there is no such folder, or its `metadata.status` is `scoped`, say so and stop: the Front Door routes the request. Done when the skill has a body to check.
2. Run the Harness MCP tool `lucid-harness:lint` with the skill's name (or `bun run harness lint <name>`). Keep each finding with its rule ID, file, severity and message. Done when you have the full list of findings.
3. Run the Harness MCP tool `lucid-harness:eval` with `<name> --static` (or `bun run harness eval <name> --static`). Note the static Baseline result: `match`, `mismatch`, `stale` or `none`. Done when you have the result.
4. Review what the Linter cannot judge. Read [the body template](references/body-template.md), the skill's `metadata.deliverable`, and for a Front Door its own entry in `GLOSSARY.md`. Check that:
   - a Front Door's description opens with the Identity Hook of that entry, and its `Use when …` names every branch of the routing table, except the jobs of an extra Front Door;
   - Definition of done agrees with `metadata.deliverable`;
   - each Principle gives its reason;
   - no sentence does nothing, and no phrase stands where a known word would do, as the template's Register part says;
   - Boundaries name no skill and hand back to the Front Door;
   - no part of the body casts the model as a role, such as "You are…".

   If the body was rewritten, also get the old body, the last version of `SKILL.md` before the rewrite, from `lucid:git`, and check that every invariant of the old body is present, and that the body grew to about 1.5× the old tokens or less, or that the old body was too thin to steer. Done when each check has passed, or has a review finding with its place in the body.
5. If the lint has one or more errors, skip the paid Evals and go to step 8. Tell the user that paid Evals run only on a clean lint. Done when the lint has no errors, or the user knows why the Evals did not run.
6. Run `lucid-harness:eval` with `<name> --estimate` (or `bun run harness eval <name> --estimate`), which costs nothing. Show the user the agent runs and the cap from its output, and ask whether to run the paid Evals. Done when the user has said yes or no.
7. If the user said yes, run `lucid-harness:eval` with `<name> --paid` (or `bun run harness eval <name> --paid`). Read the Verdict for the skill: `no regression`, `inconclusive`, `confirmed` or `no baseline`. If the run stopped at the cap, say that the results are partial. If the user said no, record that the Evals did not run. Done when you have the Verdict, or the reason there is none.
8. Put the fixes in order. Lint errors come first, then a `confirmed` regression and each failed case, then the warnings and the review findings, then an `inconclusive` Verdict. For each rule ID, read its statement with the Harness MCP tool `lucid-harness:standard_rule` (or `bun run harness standard rule <ID>`) and give the fix it asks for. Done when each finding has one fix in the order.
9. Report in three parts: the Linter findings, with the review findings after them; the Verdict against the Baseline; and the fix order. Save the result as `check-<skill>.md` through `lucid:workspace`, when the rule on saving below asks for it. Done when the user has the report, and so does the Workflow File, if one is saved.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- This skill reads and runs checks only. Keep every file of the skill as it is, and put each fix in the report instead.
- Paid Evals run only on a clean lint, after the free estimate, and only when the user says yes.
- `no regression` means only that no drop was seen. It is not a gain, also when the mean rose: word it as "no drop was seen".
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

One check report, written in full sentences, in three parts: the Linter findings, each with its rule ID, file and severity, then the review findings, each with its place; the Verdict against the Baseline, or the reason there is none; and the fix order, lint errors first, one fix for each finding. Stop when the user has the report, and so does the Workflow File, if one is saved.
