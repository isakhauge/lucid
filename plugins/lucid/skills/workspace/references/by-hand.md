# The single steps

What `scripts/mission.ts` does in one step, for when it cannot run. Do only what is missing: look first at what it did already. Read [the workflow file reference](workflow-files.md) for the names, the forms and the two layouts.

1. If the Mission has no `mission.md`, read the goal of each Mission of the same repo first, also of those that have ended. If one has this goal, also in other words, use that one, and ask first if it has ended. Otherwise open it: write that file in the reference's form, with `layout: 2` unless the folder is flat, the goal, and the repo, if there is one. Delegate to [git](../../git/SKILL.md) for the path of the repo's main checkout and the current branch. If the home of Missions lies inside a repo and has no `.gitignore`, write one there with the one line `*`.
2. For a worktree that is there already, have [git](../../git/SKILL.md) check that git works in it and that no files are staged as deleted. For a new one, Delegate it to [git](../../git/SKILL.md), at the path in the Mission that the reference gives, with the branch and the start that you settled. Then add the worktree to "Repos" and a line to the log.
3. For a result, write its file in the reference's form, in the folder that the layout of the Mission gives. For a file that is there already, set its `status`, `updated`, `next` and `waits-for`.
4. In a Mission that was open already, add the repo to "Repos" if its line is missing, set `updated`, `next` and `waits-for` to the same as in the file, and add one line to the log on what was found, decided or tried, with the file that holds it.
5. Search each file you wrote for secrets and personal data, and redact what you find.

Write over no file that exists, and leave every earlier entry as it is.
