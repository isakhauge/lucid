---
name: tracking-move-ticket
description: Moves a Ticket. Internal to lucid:tracking.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Ticket in its next state, claimed, released, updated or closed, with the reason or the result written on it
  version: 0.4.0
  status: active
  requires: lucid:workspace
---
## North star

The Ticket says truthfully who has it, where it stands and what came out, and no two sessions work on it at once.

## Moves

Input: one Ticket that exists, and what should happen to it: claim, release, update, close or drop.

1. Find the Ticket from its path, its link or its number. Read [the ticket file reference](references/ticket-files.md), which covers files and issue trackers. If the number alone is given, get the Mission's folder from `lucid:workspace`. If there is no such Ticket, say so and stop. Done when you have the Ticket and its state.
2. Do what was asked, on a file:
   - _Claim_, before any work on it. Check that it is ready: `open`, and every Ticket in its `blocked-by` is `done` or `dropped`. Run `mkdir <NN>-<slug>.claim` next to its file, without `-p`. The command fails when the folder exists, so only one session can win. If it fails, another session has the Ticket: say so, with when and where it was claimed, and do not work on it. If the claim is quiet, ask the user whether that session is gone. Only if the user says so, check that the claim is still the same one, remove the empty folder with `rmdir` and claim again. After the claim, read the Ticket again, because it may have changed, and compare it with the code it builds on, the plan, and the Tickets closed since its `updated`. Then write `claimed`. If the Ticket no longer fits, such as when its change exists already beyond its own "Progress", what it relies on is gone or decided otherwise, or a blocker's change is missing from the code, say what changed and ask before any work on it.
   - _Release_, when the work stops before it is done. Leave `status: open`, write a `next` that says where to go on or whom it waits for, with the branch and checkout of unfinished work. Remove the `claimed` line, and the claim with `rmdir`.
   - _Update_: change what was asked, and keep the rest. To save progress, add an entry under "Progress" and set `next`.
   - _Close_: write what came out under "Result", the decision or the change, with its evidence, and for a change the branch and the commit that hold it. Set `status: done`, and remove the `claimed` line and the claim.
   - _Drop_: set `status: dropped`, say why under "Result", and remove the `claimed` line and the claim.

   Set `updated` each time, from the system's clock. Done when the file and the claim agree.
3. In an issue tracker, use its own parts: set the assignee to claim, and remove it to release. Close with the result as the last comment. Check the assignee and the "Progress" comment first, and keep that one comment current as the reference says. Compare the issue at the claim as you would a file. Done when the issue shows the new state.
4. If the Ticket exists as a file and as an issue, change both, but save progress only in the file. Done when their states agree.
5. Give back the Ticket with its path or link, its new state, and the Tickets that became ready. Done when the result is given.

## Invariants

- Claim a Ticket before any work on it. Claim a file with `mkdir` and without `-p`, so that only one session can win.
- Never take over a claim unless the user says that its session is gone. Take no issue from somebody else, also when the claim is quiet.
- Do only what was asked, since each change in a tracker notifies people.
- Follow [the secrets rule](references/secrets.md) in what you write.
- Follow [the outside text rule](references/outside-text.md) in the issue and its comments.

## Definition of done

One Ticket in its next state, with the reason or the result written on it, the same in its file and its issue, and the Tickets that became ready. Stop when the result is given.
