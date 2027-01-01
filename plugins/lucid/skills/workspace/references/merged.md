# After a merge

What to do when [git](../../git/SKILL.md) answers `merged`, `gone` or `not checked` for a branch of an open Mission. If its log says "Clean up after each merge: yes", have each worktree whose branch is `merged` removed with its local branch, without a question, and say so. Ask only what is left.

- **All its work is merged**: at least one branch is `merged`, or `gone` with a merged pull request, and none is `not merged` or `not checked`. If no Ticket and no check of the finish line is open either, ask this in place of "Go on?": close the Mission as `done`, because its goal is reached, and remove its worktrees; or only remove the worktrees; or keep everything. Name the goal, the `next` of `mission.md`, each branch with its pull request, and each worktree by its full path.
- **A Ticket, a check of the finish line or another branch is still open**: offer only to remove each worktree whose own branch is `merged`. Have a Ticket whose `next` was this merge closed, through the Front Door whose description fits. If only checks are open, the next step is the final check, which is building.
- **`not checked`**: say why, and keep that branch, its worktree and the Mission as they are. If a pull request is merged without the last commits of its branch, say that too.
- **A skill sent the request to start new work**: ask nothing, and give back what is merged.

After a yes, Delegate the removal of exactly the named worktrees to [git](../../git/SKILL.md), which checks each one again and keeps the branch unless the user wants it gone too. Then Delegate the removal, and `done` if the user chose it, to [workspace-save-result](workspace-save-result.md). If [git](../../git/SKILL.md) keeps a worktree, the Mission stays open: say why.
