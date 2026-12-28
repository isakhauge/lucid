# One script opens a Mission, makes its worktree and saves in it

To open a Mission for an edit, Lucid went from `workspace` to `git` and back: one skill found the main checkout, another the branch, a third made the worktree, and the model wrote `mission.md` by hand from a form that it read first. No step of this needs judgment, and each one is a turn that reads the whole conversation again.

[ADR 0026](0026-a-mission-sorts-its-files-by-concern.md) has the script also choose the folder of each result. [ADR 0027](0027-a-mission-lists-its-sessions.md) has it show the other Missions of the repo before it opens one, and list the session. It is now a Shared File, because `workspace-resume-work` runs it too.

`workspace-save-result` now runs `scripts/mission.ts`, which does these steps at once: it opens the Mission, makes the worktree, writes a new result, and updates `mission.md`. The skill still decides what goes in: which Mission, which branch, whether something is a secret, and what to ask the user.

This makes one exception to [ADR 0010](0010-git-does-all-git-work.md), and changes who makes the worktree in [ADR 0012](0012-missions-hold-all-saved-work.md) and [ADR 0019](0019-lucid-edits-in-worktrees.md): the script reads the repo and runs `git worktree add`, and no other git command that changes something. No skill of `workspace` gives a git command itself, so `DL-004` stands. All other git work stays in `git`, such as the removal of a worktree, and `git` still makes the worktree when the script cannot run.

## What the script holds to

- It overwrites no result and deletes nothing. In `mission.md`, it replaces only the opening lines, the date of a session and, when the request says so, the goal, whose old text goes into the log. It adds to the rest.
- It looks at everything that can be in the way before it changes anything, and then refuses with the reason. A branch, a file or a name that is taken is not used without being told to. A worktree in which git does not work, that is locked, or whose files are mostly staged as deleted is not used at all, because a commit there could lose files.
- It leaves the user's own checkout as it is, with its uncommitted changes. It lists these, and the ignored files that the worktree lacks, by name only.
- It asks nothing. What only the user can settle ends as a line that starts with `refused:`, and the skill asks.
- The same request twice changes nothing the second time. Two runs at once wait for each other, through a lock that the system frees when a run ends or is killed.
- Text from the conversation reaches it on its standard input, never as an argument, so a shell cannot run a part of it.

`scripts/mission.test.ts` tries each of these on real repos.

## Considered Options

- **Let `lucid:git` run the script**: rejected. The rule of ADR 0010 would need no exception, but the way through a second Front Door is most of what the script saves, and `git` sits on a lower Layer and knows no Mission.
- **Two scripts, one in each Skill Domain**: rejected. A failure between them would leave a worktree that no `mission.md` names.
- **Start the script without a question from Claude Code, as for the gallery**: rejected. It writes to the path that the skill gives it, which is in the home of Missions, and makes a branch in the repo, and git can then run a hook of the repo. The guide gives no line that allows it either. A rule with a star before the name of the script also allows any other script and any option of Bun, such as `-e` with any code. A rule without one holds the version in its path, so it breaks at each update.
- **Let the script change results that exist**: rejected. What an entry supersedes needs judgment.

## Consequences

- Saving a result is now a shell command and not an edit. Who has allowed only edits in `~/.lucid/missions/` may be asked before the script runs. A yes for that one command is enough.
- Without Bun, or when the script fails, the skill says so and takes the single steps, in `references/by-hand.md`.
- The home of Missions holds an empty file `.lock`.
