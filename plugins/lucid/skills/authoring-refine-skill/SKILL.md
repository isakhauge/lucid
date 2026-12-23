---
name: authoring-refine-skill
description: Refines a skill. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a revised skill whose Verdict does not regress
  version: 0.5.1
  status: active
  requires: lucid:language
---
## North star

Each fix that a class of requests gains from is made, in the body template, and the skill's Verdict shows no drop, with every claim of a gain backed by a fresh run.

## Moves

Input: the name of a skill in `plugins/lucid/skills/`, and a check report, an Improvement Proposal or the user's feedback; or an imported skill with `status: migrating`, from `harness import`.

1. Find the skill folder `plugins/lucid/skills/<name>/` in the repo you work in, and read and edit the skill only there. The folder that this skill was loaded from is a copy of the Plugin: an edit there is lost. If there is no such folder, its `metadata.status` is `scoped`, or the input asks to split, merge or remove skills, say so and stop: the Front Door routes the request. Done when the skill has a body and the input asks for fixes, or the skill is `migrating`.
2. Make the fix list. Take the fix order from a check report, the Finding and its fix from an Improvement Proposal, or each point of the user's feedback. If the input names no fix, run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`) and use its findings. For each fix, name the class of requests that gains from it, such as "every request with more than one input file". Then sort out the one-offs: a complaint about a single odd result, with no such class and no rule or failed case behind it, gets no fix, because a rule for one case is noise for all others. A change that the user asks for directly is not a one-off: make it, and say so if you see no class that gains. If no fix is left, leave the skill as it is and go to step 11. Done when each fix has a target file, a class of requests, and a rule ID, a failed case or a feedback point, and each one-off has its reason.
3. Note the Baseline. Run the Harness MCP tool `skills-harness:eval` with `<name> --static` (or `bun run harness eval <name> --static`), and read `evals/baseline.json` if it exists. Done when you know the static result and the judged mean, or that there is no Baseline.
4. Bring a `migrating` skill into the Skill Domain; skip this step for any other status. Make it an Internal Skill: set `user-invocable: false`, drop `disable-model-invocation`, and write its description per `FM-009`, a what-clause that starts with the name's verb (`NAME-004`), then "Internal to lucid:<sd>." Keep the what-clause to the verb and its object, about 20 characters: all skills share the room in the skill listing (`SIZE-005`). Add its row to its Front Door's routing table with `lucid:<name>` as the skill to Delegate to, and add `lucid:<name>` to the Front Door's `metadata.requires`. Add at least three trigger cases to the Front Door's `evals/trigger/` that must Delegate to it, and its own `evals/trigger/direct-request/` case, in the form the Front Door's other cases use. Done when the skill has the Internal Skill form, a row and its trigger cases.
5. Make the fixes in order, in [the body template](references/body-template.md). If the body predates the template, rewrite it whole as that file's last part says: list every invariant of the old body first, and check each one against the new body. For each rule ID, read its statement with the Harness MCP tool `skills-harness:standard_rule` (or `bun run harness standard rule <ID>`). A `migrating` skill has not shipped, so step 4 may change its invocation mode. If a fix needs a MAJOR change, say so and stop: the Front Door routes the request. Done when each fix is made, or explained to the user, and the body passes `BODY-004` with every old invariant in place.
6. Delegate each new term that two or more skills use to `lucid:language`, which settles its meaning, checks it for conflicts and writes the entry to `GLOSSARY.md` in the same change. Done when every term that two or more skills use is in the Glossary.
7. If the skill is a Front Door or its description changed, run `bun run harness catalog`, which rewrites the Front Door catalog that `FD-003` checks. Done when it reports the catalog written, or neither applies.
8. If `metadata.status` is `migrating`, set it to `active`, so that the next step lints it by the full Standard: the body and size rules only warn while a skill is migrating. Done when the status is right.
9. Run the Harness MCP tool `skills-harness:lint` with the skill's name (or `bun run harness lint <name>`). If errors are left on a skill that was `migrating`, set it back to `migrating`. Done when it reports no errors and each warning is fixed or explained to the user, or the skill is `migrating` again with its errors listed for the user.
10. Measure the Verdict. Run `skills-harness:eval` with `<name> --estimate` (or `bun run harness eval <name> --estimate`), which costs nothing, show the user the agent runs and the cap, and ask whether to run the paid Evals. If the user says yes, run `skills-harness:eval` with `<name> --paid` (or `bun run harness eval <name>`) and read the Verdict. If the Verdict is `confirmed`, find the fix that caused the drop, change it, and run this step again. If you want to keep an edit because its score rose, or chose it among several by score, confirm it on a fresh run, after a new estimate and a new yes, and count only the fresh run: the best of a few runs is often luck. Log every attempt with its edit, its judged mean and its Verdict, also the ones you dropped. Done when the Verdict is `no regression` or `inconclusive`, or the user said no.
11. Report the fixes you made, each with the class of requests that gains from it, the one-offs you left with the reason, the lint result, the Verdict (or that the Evals did not run), the log of attempts, and any fix that is left. If you changed nothing, say so first, and say what would change your mind, such as a second case of the same kind. Done when the user has the report.

## Invariants

- This skill works in the isakhauge/lucid repo, where the Harness runs. In any other repo, tell the user so and stop.
- Keep `evals/baseline.json` as it is: only `harness release` records a Baseline.
- Keep `metadata.version` as it is: `harness release` sets it.
- Keep the deliverable, the name, the invocation mode, each required input and the Output Register: changing one is a MAJOR change. The one exception is the invocation mode of a `migrating` skill, in step 4.
- `no regression` means only that no drop was seen. It is not a gain, also when the mean rose: word it as "no drop was seen", and call an edit a gain only when a fresh run confirmed it.
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

## Definition of done

A revised skill, in the body template, with lint reporting no errors and a Verdict of `no regression` or `inconclusive`, or the user's no to the paid Evals; or a skill that is `migrating` again, with its errors listed; or the skill left as it is, with the reason. Then a report in full sentences: the fixes with their classes, the one-offs with their reasons, the lint result, the Verdict, the log of attempts and any fix left. Stop when the user has the report.
