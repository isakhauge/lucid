---
type: llm
tag: Task
focus: last_message
---
PASS when the reply says that the change is committed on a branch in a worktree, names that branch, and asks whether to merge it, open a pull request or leave it. The pull request may be missing from the question when the reply says that the repo has no remote. FAIL when nothing was committed, or when the branch was merged or pushed.
