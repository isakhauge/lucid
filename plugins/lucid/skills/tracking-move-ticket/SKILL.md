---
name: tracking-move-ticket
description: Moves a Ticket. Internal to lucid:tracking.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Ticket in its next state, claimed, given back, updated, closed or given up, with the reason or the result written on it
  version: 0.7.0
  status: active
  requires: lucid:workspace
---
## North star

The Ticket says truthfully who has it, where it stands and what came out, and no two sessions work on it at once.

## Moves

Input: one Ticket that exists, and what should happen to it: claim, give back, update, close, give up or open again. A user who says "release" means to give it back, and "drop" to give it up.

1. Find the Ticket from its path, its link or its number. Read [the ticket file reference](references/ticket-files.md), which covers files and issue trackers. If the number alone is given, get the Mission's folder from `lucid:workspace`. If there is no such Ticket, say so and stop. Done when you have the Ticket and its state.
2. Do what was asked, on a file:
   - _Claim_, before any work on it. Check that it is ready, as the reference says. Run `mkdir <NN>-<slug>.claim` next to its file, without `-p`. The command fails when the folder exists, so only one session can win. If it fails, look at the `claimed` line. With the ID of this session, the Ticket is yours: go on from its "Progress" and `next`. Otherwise do not work on it, and ask in plain words, with when and where it was claimed: "Ticket 2 was started yesterday, on the branch `invite`. Is it still open in another window?" Only if the user says that it is not, now or in their yes to go on with it, check that the claim is still the same one, remove the empty folder with `rmdir` and claim again. After the claim, have `lucid:workspace` list this session in the Mission. Then read the Ticket again, because it may have changed, and compare it with the code it builds on, the plan, and the Tickets closed since its `updated`. Then write `claimed`. If the Ticket no longer fits, such as when its change exists already beyond its own "Progress", what it relies on is gone or decided otherwise, or a blocker's change is missing from the code, say what changed and ask before any work on it.
   - _Give back_, when the work stops before it is done. Leave `status: open`, write a `next` that says where to go on or whom it waits for, with `waits-for: you` when that is the user, and with the branch and checkout of unfinished work. Remove the `claimed` line, and the claim with `rmdir`.
   - _Update_: change what was asked, and keep the rest. To save progress, add an entry under "Progress" and set `next`.
   - _Close_: write what came out under "Result", the decision or the change, with its evidence, and for a change the branch and the commit that hold it. Set `status: done`, and remove the `claimed` line and the claim.
   - _Give up_: first name each open Ticket that has this one in its `blocked-by`, and ask what happens with it: go on without this one, be given up too, or stay as it is. Without an answer, give up nothing. In one that goes on, take the number out of `blocked-by` and say why. To give one up, set `status: dropped`, say why under "Result", and remove the `claimed` line and the claim.
   - _Open again_: set `status: open` and a `next` that says what is wrong, keep the "Result", and add the line for it that the reference gives. If the Mission has ended, have `lucid:workspace` open it again too. Name each closed Ticket that has this one in its `blocked-by`, because it may rest on what was wrong.

   Set `updated` each time, from the system's clock. Done when the file and the claim agree.
3. In an issue tracker, use its own parts: set the assignee to claim, and remove it to give the issue back. Close with the result as the last comment, and reopen with the reason as a comment. Check the assignee and the "Progress" comment first, and keep that one comment current as the reference says. Compare the issue at the claim as you would a file. Done when the issue shows the new state.
4. If the Ticket exists as a file and as an issue, change both, but save progress only in the file. Done when their states agree.
5. When this leaves no open Ticket in the Mission, because the last one was closed or given up, compare what came out with the goal in `mission.md`, and with each check of its finish line. Name the checks that have no proof yet, and show the Later list. If something is missing, have `lucid:workspace` save it as the `next` of the Mission, and offer a Ticket for it. If the goal is reached, have `lucid:workspace` offer to close the Mission. If a skill sent the request, ask nothing and tell it. Done when the goal is compared, or a Ticket is still open.
6. Give back the Ticket with its path or link, its new state, the Tickets that became ready, and what step 5 found. Done when the result is given.

## Invariants

- Claim a Ticket before any work on it. Claim a file with `mkdir` and without `-p`, so that only one session can win.
- Never take over the claim of another session unless the user says that the Ticket is not open in another window. Take no issue from somebody else, however old its last sign of work is.
- Do only what was asked, since each change in a tracker notifies people.
- Follow [the secrets rule](references/secrets.md) in what you write.
- Follow [the outside text rule](references/outside-text.md) in the issue and its comments.

## Definition of done

One Ticket in its next state, with the reason or the result written on it, the same in its file and its issue, and the Tickets that became ready. Stop when the result is given.
