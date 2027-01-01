<!-- generated-from: shared/references/checks.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# How built work is checked

One review, one repair and one second look, and then a final check by somebody who did not build. Searching for faults has no end of its own, so this rule sets one.

## One review, one repair, one second look

Each ticket gets this once, and so does any other change that the user wants reviewed. In a set of tickets, the workflow that builds the set does it, and not the one that builds a ticket.

1. Run the full checks of the project once, before the review. The run that ended the building counts.
2. Have `lucid:building-inspect-changes` review the whole change.
3. Repair what is serious, all in one go: behavior that is wrong or missing, lost data, a security gap, or a broken rule of the project. Until the repair is done, run only the tests that it concerns. Then run the full checks once more.
4. Have the same skill look at the repair alone: is each serious finding gone, and did the repair break something?

If the review finds nothing serious, steps 3 and 4 fall away. A check of the host that fails because of the change is a serious finding too.

No second repair follows. If something serious is left after step 4, the change is neither merged nor offered, also on an earlier request. Say what it is, and ask the user: cut the ticket into a smaller piece, or make the decision that is missing. Recommend one. Name the other findings in the report, and repair none of them unasked.

## The final check

It is due when a Mission with a finish line has no open ticket left and its last change is merged, or made where no merge follows, such as in the user's own checkout.

1. Have `lucid:git` make a new worktree from the newest state of the branch that holds the merged result, or use the folder where the change was made.
2. Start one fresh helper that built and reviewed nothing. Give it the finish line and that worktree, and no ticket, review or history. It tries each check there, looks for nothing else and repairs nothing. For each check it gives back whether it passes, with its proof: the command and its output, or a picture. Without subagents, say so, and do this yourself.
3. Once the helper has answered, have `lucid:git` remove that worktree with its branch. Have `lucid:workspace` mark each check that passes, with its proof. A check that only a person can judge is a question to the user.
4. A check that fails becomes one new ticket, or a question when the user has to choose. Once that ticket is merged, have a fresh helper try this check and the "Never:" one again, and no other. If it fails again, ask the user, and file no further ticket.
5. Show each check with its proof, and the whole Later list. If all passed, offer to close the Mission, through `lucid:workspace`.
