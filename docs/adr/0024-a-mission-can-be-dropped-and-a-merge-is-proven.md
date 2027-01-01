# A Mission can be dropped, and a merge is proven before anything goes

Partly superseded by [ADR 0030](0030-work-is-built-in-small-pieces-with-one-review-each.md): after a merge, the local branch goes with its worktree, when the user agreed to that for the Mission.

A Mission could end in one way only: `done`, when its goal was reached. One that the user gave up stayed `open`, and Lucid kept offering it. The same happened after a merge that Lucid did not make itself. When a pull request was merged on GitHub, nothing closed the Mission or removed its worktree. After a squash or a rebase merge, even the user could not have Lucid clear it, because Git calls such a branch unmerged for ever.

A Mission now ends as `done` or as `dropped`, the word that Tickets already have. A dropped one has the user's reason in its log and is no longer offered. It stays in its folder until the user clears it, and it can be opened again. Only the user decides to drop one.

When a user resumes work, `workspace-resume-work` has `lucid:git` check the branches that the open Missions record. If they are merged, Lucid offers to close the Mission and remove the worktree. It does neither without a yes, and the branch stays.

`shared/scripts/merged.ts` decides whether a branch is merged. It counts in two cases:

- The main branch holds the last commit of the branch.
- A pull request that was merged into the main branch holds that commit. GitHub keeps the commits of a pull request after a squash. A commit holds all the ones before it, so then no commit of the branch is missing.

A commit made after the merge, an amended commit and a rebased branch are in neither, so the worktree stays. Without `gh`, a login or a connection, the answer is `not checked`, and everything stays.

This changes two earlier rules. [ADR 0012](0012-missions-hold-all-saved-work.md) refuses to clear a Mission while a worktree in it holds unmerged work, and [ADR 0021](0021-missions-hold-artifacts.md) lets only a tossed version leave an unmerged branch behind. Commits on a branch no longer stop the clearing of a dropped Mission, because the branch stays in its repo. Uncommitted changes and new files still stop it, and so do commits in a clone of its own.

## Considered Options

- **Compare the files of the branch with main**: rejected. It works without a connection, but main can hold the same files and lack a commit, such as one that was made and taken back. The rule would also be harder to explain.
- **Trust the name of the branch**: rejected. A name can be used again, and commits can follow the merge.
- **Close the Mission by itself after a merge**: rejected. A merged branch does not prove that the goal is reached.
- **Let a skill drop a Mission that is old or replaced**: rejected. Only the user knows whether they gave it up.

## Consequences

- Resuming work can ask GitHub about each recorded branch. This sends the branch name to the host that the repo already has as its remote.
- Only `gh` is asked. A squash merge on another host, such as GitLab, stays `not checked`.
- A pull request that went into another branch does not count, also when that branch reached main later.
- A branch that was deleted here cannot be compared any more. Lucid then names the merged pull request of the same name, and removes nothing on its word.
