# One Skill Domain does all git work

Git commands were spread over the skills: `building` made branches, worktrees and merges, `inquiry` ran a bisect, `workspace` listed worktrees, and a Shared File told every skill with Workflow Files how to find the main worktree. Each place had its own safety rules, and nothing said how to commit, open a pull request or file an issue. Lucid now has a `git` Skill Domain, and everything about git is defined there. Any other skill that needs git Delegates to its Front Door, `lucid:git`, and gives no git command itself. `DL-004` fails one that does.

`git` sits at Layer 0, because `inquiry` at Layer 1 needs it and a skill may only Delegate downward. `workspace` needs it too, so it moves from Layer 0 to Layer 1. No skill Delegates to `workspace`, so nothing else moves.

## Considered Options

- **Only commits, pull requests and issues in `git`, and the rest where it is used**: rejected. The same rules, such as never to force a removal, would be written in several places and drift apart.
- **An exception for the one read-only command that finds the folder of `.lucid/`**: rejected. A rule with no exception is easier to check and to explain.
- **Name the Skill Domain `publishing`**: rejected. `git` is the word users type. It is also the name of a program, so `DL-003` and the inventory map read `git` with arguments as a shell command, and not as the skill.

## Consequences

- A skill that saves or resumes a Workflow File loads `lucid:git` and one more skill to learn the path, once in a session. That costs tokens in each such session.
- `git` depends on no other Skill Domain, and its own skills never name its Front Door, which would be a cycle (REQ-002).
- Lucid can now push a branch, open a pull request and create issues. It does so only when the user asks, and never forces a push unasked.
- `cover`, `commit`, `open`, `file`, `locate`, `trace`, `arrange` and `merge` join the closed verb list.
