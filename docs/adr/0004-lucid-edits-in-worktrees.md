# Lucid edits a repo in a worktree, not in the user's checkout

When an agent edits the checkout that the user works in, their uncommitted changes mix with its own, and they have to stop while it works. So Lucid makes each edit of a repo's files in a worktree inside the Mission, on a branch of its own. It makes the worktree at the first edit without a question, commits there without a question, and merges or pushes only after a yes. Work that edits no file of a repo gets no worktree.

Three cases differ: the user asked for edits in their checkout, the session already runs in a linked worktree, or the folder has no git repo, where Lucid asks first.

After a merge, the worktree and its local branch go when the user agreed to that, once for each Mission, and only when they hold nothing that is not saved or not merged. A branch counts as merged when the main branch, or a pull request merged into it, holds its last commit.

## Considered Options

- **Ask each time whether to make a worktree**: rejected. The question costs a step, and one wrong answer puts edits in the user's checkout.
- **A worktree for code only**: rejected. An ADR or a Glossary entry changes the checkout just as code does.
- **Never edit in the checkout, also when asked**: rejected. The checkout is the user's. Lucid does it on request and never suggests it.
- **Compare the files of a branch with the main branch to see whether it is merged**: rejected. The main branch can hold the same files and lack a commit.

## Consequences

- The user sees the work on a branch, and not in their open editor.
- A new worktree has no installed packages, no ignored files and none of the uncommitted changes. Lucid names what matters, and asks before it copies a file that may hold a secret.
- After a squash or a rebase merge, only GitHub's `gh` can prove the merge. Without it, or on another host, the answer is "not checked", and everything stays.
