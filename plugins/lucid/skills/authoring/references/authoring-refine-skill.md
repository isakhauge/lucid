# authoring-refine-skill

Refines a skill.

## North star

Each fix that a class of requests gains from is made, in the body template, with no invariant lost, and no gain is claimed that no run showed.

## Moves

Input: the name of a Lucid skill, and a check report or the user's feedback.

1. If the user says what a skill did and what they wanted instead, or asks about their saved notes, read [how mistakes are noted](mistakes.md) and follow it, in any repo. Go on only for a pattern, or if the user asks for the change now. Done when the note is saved or declined, and you know whether a fix follows.
2. Find the skill in the repo you work in, and read and edit it only there. The folder that this skill was loaded from can be an installed copy: an edit there is lost. If there is no such skill, it is still a Skill Brief, or the input asks to split, merge or remove skills, say so and stop: the Front Door routes the request. Done when the skill has a body and the input asks for fixes.
3. Make the fix list. Take the fix order from a check report, the pattern from the notes, or each change the user asks for. If the input names no fix, run `bun run skills check` and use its findings. For each fix, name the class of requests that gains from it, such as "every request with more than one input file". A one-off, with no such class and no finding, failed trial or pattern behind it, gets no fix, because a rule for one case is noise for all others. A change that the user asks for is no one-off: make it, and say so if you see no class that gains. If no fix is left, leave the skill as it is and go to step 7. Done when each fix has a target file, a class and its source.
4. Settle the checkout as [the worktree reference](worktrees.md) says. From here on, work there. Done when it is settled.
5. Make the fixes in order, in [the body template](body-template.md). If the source of a file is in `shared/`, edit it there. If a fix changes the deliverable, the name or a required input, say so and ask first, because other skills can rely on it. Delegate each new term that two or more skills use to [language](../../language/SKILL.md), which writes it to `GLOSSARY.md` in your checkout. Done when each fix is made, or explained to the user, with every old invariant in place.
6. Run `bun run skills sync`, and then `bun run skills check`. For a fix of behavior, offer to run the request that failed, before and after the fix, each in a fresh subagent, and say that runs use the user's model and can cost money. Done when the check has no error, and the runs are made or declined.
7. Commit as the worktree reference says, through [git](../../git/SKILL.md). Report the full path and the branch, each fix with the class of requests that gains from it, the one-offs you left with the reason, the result of the check, each run, and any fix that is left. If you changed nothing, say so first, and say what would change your mind. In a worktree of a Mission, end with the question what happens to the branch, as the reference says. Done when the user has the report, and an answer, if any, is carried out.

## Invariants

- Skills are changed only in a checkout of the Lucid repo. In any other repo, do step 1 only, tell the user so and stop.
- Without a run that failed before and passes after, say that the fix is not proven.
- Ask the user every question as [the question rule](questions.md) says: in the platform's question dialog, if it has one. Read that file before the first question, and not when there is none.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.

## Definition of done

A revised skill in the body template with a clean check, or the skill left as it is, with the reason and any note saved. Then the report of step 7, in full sentences. Stop when the user has the report.
