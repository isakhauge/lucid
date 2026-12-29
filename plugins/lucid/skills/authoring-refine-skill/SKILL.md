---
name: authoring-refine-skill
description: Refines a skill. Internal to lucid:authoring.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a revised skill whose Verdict does not regress
  version: 0.11.0
  status: active
  requires: lucid:git lucid:language lucid:workspace
---
## North star

Each fix that a class of requests gains from is made, in the body template, and the skill's Verdict shows no drop, with every claim of a gain backed by a fresh run.

## Moves

Input: the name of a Lucid skill, and a check report, an Improvement Proposal or the user's feedback; or an imported skill with `status: migrating`, from `harness import`.

1. If the user says what a skill did and what they wanted instead, or asks about their saved notes, read [how mistakes are noted](references/mistakes.md) and follow it, in any repo. Go on only for a pattern, or if the user asks for the change now. Done when the note is saved or declined, and you know whether a fix follows.
2. Find the skill folder `plugins/lucid/skills/<name>/` in the repo you work in, and read and edit the skill only there. The folder that this skill was loaded from is a copy of the Plugin: an edit there is lost. If there is no such folder, its `metadata.status` is `scoped`, or the input asks to split, merge or remove skills, say so and stop: the Front Door routes the request. Done when the skill has a body and the input asks for fixes, or the skill is `migrating`.
3. Make the fix list. Take the fix order from a check report, the Finding and its fix from an Improvement Proposal, the pattern from the notes, or each change the user asks for. If the input names no fix, run `bun run harness lint <name>` and use its findings. For each fix, name the class of requests that gains from it, such as "every request with more than one input file". A one-off, with no such class and no rule, failed case or pattern behind it, gets no fix, because a rule for one case is noise for all others. A change that the user asks for is no one-off: make it, and say so if you see no class that gains. If no fix is left, leave the skill as it is and go to step 12. Done when each fix has a target file, a class and its source, and each one-off has its reason.
4. Settle the checkout as [the worktree reference](references/worktrees.md) says. From here on, work there. Note the Baseline. Run `bun run harness eval <name> --static`, and read `evals/baseline.json` if it exists. Done when you know the static result and the judged mean, or that there is no Baseline.
5. Only for a `migrating` skill, bring it into the Skill Domain. Read [how an imported skill joins its Skill Domain](references/migrating.md) and follow it. Done when it has the Internal Skill form, a row and its trigger cases, or the skill has another status.
6. Make the fixes in order, a pattern's only after its Eval case as [the note reference](references/mistakes.md) says, in [the body template](references/body-template.md). If the body predates the template, rewrite it whole as that file's last part says. For each rule ID, read its statement with the Harness MCP tool `lucid-harness:standard_rule` (or `bun run harness standard rule <ID>`). If a fix needs a MAJOR change, say so and stop: the Front Door routes the request. Done when each fix is made, or explained to the user, and the body passes `BODY-004` with every old invariant in place.
7. Delegate each new term that two or more skills use to `lucid:language`, which writes its entry to `GLOSSARY.md`: name your checkout, so that it edits there. Done when every term that two or more skills use is in the Glossary.
8. If the skill is a Front Door or its description changed, run `bun run harness catalog`. Done when the catalog is written, or neither applies.
9. If `metadata.status` is `migrating`, set it to `active`, so that the next step lints it by the full Standard. Done when the status is right.
10. Run `bun run harness lint <name>`. If errors are left on a skill that was `migrating`, set it back to `migrating`. Done when it reports no errors and each warning is fixed or explained to the user, or the skill is `migrating` again with its errors listed for the user.
11. Measure the Verdict. Run `bun run harness eval <name> --estimate`, which costs nothing, show the user the agent runs and the cap, and ask whether to run the paid Evals. After a yes, read [how the paid Evals run](references/paid-evals.md) and follow it. Done when the Verdict is `no regression` or `inconclusive`, or the user said no.
12. Commit as the worktree reference says, through `lucid:git`. Report the full path and the branch, the fixes you made, each with the class of requests that gains from it, the one-offs you left with the reason, the lint result, the Verdict, the log of attempts, and any fix that is left. If you changed nothing, say so first, and say what would change your mind. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report, and an answer, if any, is carried out.

## Invariants

- Skills are changed only in the isakhauge/lucid repo, where the Harness runs. In any other repo, do step 1 only, tell the user so and stop.
- Edit, and run `bun run harness`, only in the settled checkout. The Harness MCP tools read the session's own checkout, so use them only to look up a rule.
- Keep `evals/baseline.json` as it is: only `harness release` records a Baseline.
- Keep `metadata.version` as it is: `harness release` sets it.
- Keep the deliverable, the name, the invocation mode, each required input and the Output Register: changing one is a MAJOR change. The one exception is the invocation mode of a `migrating` skill, in step 5, because it has not shipped.
- `no regression` means only that no drop was seen. It is not a gain, also when the mean rose: word it as "no drop was seen".
- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A revised skill, in the body template, with lint reporting no errors and a Verdict of `no regression` or `inconclusive`, or the user's no to the paid Evals; or a skill that is `migrating` again, with its errors listed; or the skill left as it is, with the reason and any note saved. Then the report of step 12, in full sentences. Stop when the user has the report.
