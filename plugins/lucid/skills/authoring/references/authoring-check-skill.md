# authoring-check-skill

Checks a skill.

## North star

The user knows where a skill falls short and what it did in a trial, with each fix in the order to make it, and the skill is left as it was.

## Moves

Input: the name of a skill of Lucid.

1. Find the skill: a Front Door is `plugins/lucid/skills/<door>/SKILL.md`, an Internal Skill is in `references/` of its Front Door. If there is none, or it is still a Skill Brief, say so and stop: the Front Door routes the request. Done when the skill has a body to check.
2. Run `bun run skills check`. Keep each finding about this skill, and name any other in one line. Done when you have the list.
3. Review what the script cannot judge. Read [the body template](body-template.md), and for a Front Door its entry in `GLOSSARY.md`. Check that:
   - a Front Door's description opens with its Identity Hook, and its `Use when …` names every row of the routing table, except the jobs of an extra Front Door;
   - Definition of done gives the output that the North star promises;
   - each Principle gives its reason;
   - no sentence does nothing, and no phrase stands where a known word would do;
   - Boundaries name no skill and hand back to the Front Door;
   - no part casts the model as a role, or needs a tool that only one platform has without saying what to do elsewhere.

   If the body was rewritten, also get the old one from [git](../../git/SKILL.md), and check that every invariant of it is present or was cut for a reason. Done when each check has passed, or has a finding with its place.
4. Offer a trial. Write three requests that the skill should take and one near miss. Ask whether to run them, and say that each run uses the user's model and can cost money. After a yes, give each request to a fresh subagent in an empty temporary folder, with the path of the skill and nothing about what you expect. Without subagents, say that no trial can run here. Done when each request has its result, or the reason there is none is known.
5. Judge each result against the Definition of done: pass or fail, with the words or the file that show it. One run can be chance, so call a single failure a sign and not a proof. Done when each run is judged.
6. Put the fixes in order: errors of the script, failed trials, findings of the review, and then warnings. Done when each finding has one fix.
7. Report in three parts: the findings, the trials and the fix order. Save the result as `check-<skill>.md` through [workspace](../../workspace/SKILL.md), when the rule on saving below asks for it. Done when the user has the report, and so does the Workflow File, if one is saved.

## Invariants

- This skill works in a checkout of the Lucid repo. In any other repo, tell the user so and stop.
- Keep every file of the skill as it is, and put each fix in the report instead.
- Run no trial without a yes. Keep the full output of each run, so that the user can check the judgment.
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.

## Definition of done

One check report in full sentences: the findings, each with its file and place; the trials, each with its request, its result and its proof, or the reason there are none; and the fix order, one fix for each finding. Stop when the user has the report, and so does the Workflow File, if one is saved.
