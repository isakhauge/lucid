# Lucid edits a repo in a worktree, never in the user's checkout

[ADR 0021](0021-missions-hold-artifacts.md) replaces how a prototype ends, and lets one that needs only the project's look do without a worktree. [ADR 0025](0025-one-script-opens-a-mission.md) has a script make the worktree of a Mission. [ADR 0026](0026-a-mission-sorts-its-files-by-concern.md) puts the worktrees of a new Mission in its folder `worktrees/`. [ADR 0030](0030-work-is-built-in-small-pieces-with-one-review-each.md) gives each ticket of a set a worktree of its own, and removes it with its branch after the merge.

Lucid asked once per Mission whether the work gets a worktree, and edited the user's own checkout after a no, or when no Mission was open. The user could not go on working there while Lucid did, and their uncommitted changes got mixed with Lucid's. Lucid now makes every file edit in a worktree at `~/.lucid/missions/<goal>/<repo>/`. It makes the worktree at the first edit and does not ask whether to. A single small edit opens a Mission too. Work that edits no file of the repo makes no worktree. Lucid commits on the worktree's branch without asking, and merges or pushes only after a yes.

This supersedes the choice in [ADR 0012](0012-missions-hold-all-saved-work.md) to ask about a worktree when a Mission opens, and the place beside the repo for a worktree without a Mission. The rest of ADR 0012 stands. `workspace` opens the Mission and records the worktree, and `git` still makes it ([ADR 0010](0010-git-does-all-git-work.md)). The Shared File `shared/references/worktrees.md` holds the rule for every skill that edits files.

The `language` skills edit files too, so they need `workspace` and `git`. Both sat on the same Layer as `language` or above it, and a skill may only Delegate downward ([ADR 0008](0008-domain-layering.md)). `language` therefore moves from Layer 0 to Layer 2. Only `authoring`, `planning` and `ask` name it, and all three sit higher.

## Considered Options

- **Ask each time, as before**: rejected by the owner. The question costs a step, and one wrong answer puts edits in the user's checkout.
- **A worktree for every Mission, as soon as it opens**: rejected. Research and plans need no checkout. The first edit is the moment that does.
- **Worktrees for code only**: rejected. An ADR or a Glossary entry changes the user's checkout just as code does.
- **Never edit in the checkout, also when the user asks for it**: rejected. The checkout is the user's. An explicit request or a line in `CLAUDE.md` is followed, and Lucid never suggests it.
- **`language` hands its text back, and the skill above it writes the file**: rejected. A user can start `/lucid:language` directly, and then no skill sits above it.
- **A hook that blocks edits in the checkout**: deferred. A hook is code that runs on every edit of every user. It comes only if Evals show that the skill text is not enough.

## Consequences

- The user sees the work on a branch and not in their open editor, until they merge it or open the worktree.
- A fresh worktree has no installed packages and no ignored files. Lucid installs packages when the work needs them, and asks before it copies a file that may hold a secret.
- A worktree starts without the uncommitted changes of the checkout. Lucid asks about them only when they touch the work.
- Git commands that the user asks for on their own checkout, such as a commit or a rebase, still act there. So does a merge they agree to, when its target branch is checked out there.
- `git` puts a worktree without a named path at `~/.lucid/missions/<branch>/<repo>/`. It sits on a lower Layer than `workspace`, so it writes no `mission.md` there.
- `inquiry`, `tracking`, `handoff`, `workspace` and `git` can no longer Delegate to `language`. None of them does.
- A set of tickets is built in one shared worktree with its integration branch, not in the user's checkout. "Checkout: current" in older tickets now means that worktree.
- A file in a folder without git is edited only after a question, also for a small rewrite.
- A Mission that recorded a no to a worktree gets one at its next edit, and the old answer is marked as superseded.
