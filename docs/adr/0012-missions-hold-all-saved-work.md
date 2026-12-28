# A Mission holds all saved work for one goal, in one home

Partly superseded by [ADR 0019](0019-lucid-edits-in-worktrees.md). [ADR 0021](0021-missions-hold-artifacts.md) adds Artifacts to what a Mission holds. [ADR 0024](0024-a-mission-can-be-dropped-and-a-merge-is-proven.md) adds a second way to end one, and changes when unmerged work stops the clearing. [ADR 0025](0025-one-script-opens-a-mission.md) has a script open a Mission and make its worktree. [ADR 0026](0026-a-mission-sorts-its-files-by-concern.md) sorts the files of a new Mission into folders. [ADR 0027](0027-a-mission-lists-its-sessions.md) lists the sessions of a Mission in it, and has a new one opened only for a new goal.

Saved work sat in `.lucid/<workflow>/` of the project where it started, and its worktrees lay beside the repo. A goal that spans several repos had no place of its own, and an agent that took over had to piece the work together. A goal now gets a Mission: one folder, `~/.lucid/missions/<goal>/`, that holds its records, its research, its scratch files and the worktrees of every repo it touches. It lasts over as many sittings as the goal needs, and any agent can go on from its files alone. It opens when a skill first has something to save, and always for `expedition` and `dream`. When it opens, Lucid asks whether the work gets a worktree. Evidence and decisions are added with their date and never rewritten, and only the status and the next step are replaced.

This replaces the workflow folder. `workspace` still owns saved state ([ADR 0011](0011-each-concern-has-one-owner.md)), and `git` still makes every worktree ([ADR 0010](0010-git-does-all-git-work.md)). The user can name another home, in the request or in `CLAUDE.md`. `git` puts a worktree at the path it is given, because it sits on a lower Layer and knows no Mission. Without a Mission, a worktree still goes beside its repo.

## Considered Options

- **A folder for each sitting**: rejected. A goal that takes five days would be spread over five folders that have to be linked.
- **Missions beside the workflow folders**: rejected. Nothing would have to change, but saved work would have two systems.
- **A Mission in the folder where the work started**: rejected. A goal can span repos, and a resuming agent would have to know which one came first.
- **Worktrees beside their repo, as before**: rejected. Clearing saved work could never touch code, but the parts of a Mission would be spread out.
- **A Mission for every use of Lucid**: rejected. Each small request, such as a commit, would leave a folder behind.
- **A worktree for every Mission, or only when code changes**: rejected. Research needs no checkout, and the user wants to choose.
- **An environment variable for the home**: rejected. Claude Code asks before it reads one in its default mode, and an Eval does not pass it on.
- **The name Session**: rejected. Claude Code and this repo use that word for one sitting.

## Consequences

- Deleting a Mission can delete code. Clearing one must refuse while a worktree in it holds uncommitted or unmerged work.
- Every skill that saves now writes outside the project. The platform may ask for permission, and a backup of the project does not hold the records.
- Two projects can choose the same goal name. A Mission records its repos, and a name that is taken is not used again.
- Existing workflow folders stay where they are, and Lucid no longer finds them after the change.
- Records grow, because nothing is rewritten. Research on agent memory found that notes which a model keeps rewriting lose their value ([Useful Memories Become Faulty](https://arxiv.org/abs/2605.12978)). Most of its numbers come from puzzles, so the effect on project notes is an inference.
