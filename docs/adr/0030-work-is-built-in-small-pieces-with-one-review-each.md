# Work is built in small pieces, with one review each

Building a set of tickets collected all of them on one integration branch. It was reviewed once, at the end, when it was large, and the user could merge everything or nothing. A review of a large change finds much, each repair gives a reason for another review, and no rule said when to stop. In a large project, most of the work went into building, reviewing and repairing.

These rules hold now:

1. **One ticket, one branch, one pull request.** A ticket is one small change through all its layers. It is reviewed and offered for merge before another ticket builds on it. At most two are built at once, and only when they change different files.
2. **Each merge is asked alone.** A "yes to all" does not cover it. While the user has not answered, only work that does not depend on the answer goes on.
3. **One review, one repair, one second look at the repair.** If something serious is left then, Lucid stops and asks: a smaller piece, or a decision. The full tests run before the review and after the repair.
4. **The final check is not done by the builder.** When the last ticket is closed, a fresh helper tries each check of the finish line on the merged result. It gets no ticket and no review, because they would tell it what to expect. A check that fails becomes one new ticket or a question, and never a new search for faults.
5. **Copies go after the merge.** The worktree and its local branch are removed when they hold nothing that is not saved or not merged. The user is asked once for each Mission.
6. **A technical question may use a real data store.** A trial gets one of its own with made-up data, runs by the rules of [ADR 0022](0022-prototypes-run-behind-a-wall.md), which do not change, and is deleted once its answer is saved.
7. **Planning settles up to four decisions in one go**, when none depends on another, after the missing facts were looked up.

`shared/references/checks.md` holds 3 and 4, and the building skills point to it. `shared/references/worktrees.md` holds 5.

**These rules are not proven yet.** No comparison shows that they find as much as the long way did, or that they cost less.

This changes earlier decisions. In [ADR 0014](0014-skills-name-where-work-goes-to-a-subagent.md), a ticket got a subagent only when it had a worktree of its own: now each one in a set has both. In [ADR 0019](0019-lucid-edits-in-worktrees.md), a set of tickets shared one worktree with its integration branch. There and in [ADR 0024](0024-a-mission-can-be-dropped-and-a-merge-is-proven.md), a branch stayed after its merge: now it goes with its worktree when the user agreed to that.

## Considered Options

- **Keep the integration branch, and review it after each ticket**: rejected. The user still gets everything at the end, and a fault in one ticket holds up the others.
- **Repair until a review finds nothing**: rejected. A reviewer nearly always finds something, so this does not end by itself.
- **No review for a ticket that is built alone**: rejected. Whether a ticket is checked should not depend on how the user started it. A small job without a ticket gets a review only when the user asks.
- **Let the builder do the final check**: rejected. Whoever built something tries it the way it was meant to be used.
- **Ask about the clean-up at each merge**: rejected. With small pieces there are many merges, and the answer seldom changes.

## Consequences

- The user gets more questions about merges, each about a smaller change.
- Each ticket installs the packages of the project in a worktree of its own, which takes time and room.
- A ticket that builds on another one waits until the user merged that one.
- A run from an earlier version, whose claims name an integration branch, goes on and merges into that branch.
- After a squash merge, git itself refuses to delete the branch. Lucid deletes it only when `merged.ts` finds its last commit in the merged pull request.
