---
name: tracking-move-ticket
description: Moves one Ticket to its next state. Internal to lucid:tracking.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Ticket in its next state, claimed, released, updated or closed, with the reason or the result written on it
  version: 0.1.0
  status: active
  requires: lucid:workspace
---
Input: one Ticket that exists, and what should happen to it: claim, release, update, close or drop.

1. Find the Ticket from its path, its link or its number. For a file, read [the ticket file reference](references/ticket-files.md). If the number alone is given, get the workflow's folder from `lucid:workspace`. If there is no such Ticket, say so and stop. Done when you have the Ticket and its state.
2. Do what was asked, on a file:
   - _Claim_, before any work on it. Check that it is ready: `open`, and every Ticket in its `blocked-by` is `done` or `dropped`. Run `mkdir <NN>-<slug>.claim` next to its file, without `-p`. The command fails when the folder exists, so only one session can win. If it fails, another session has the Ticket: say so, and do not work on it. If the user says that the other session is gone, remove the empty folder with `rmdir` and claim again. After the claim, read the Ticket again, because it may have changed.
   - _Release_, when the work stops before it is done. Leave `status: open`, write a `next` that says where to go on or whom it waits for, and remove the claim with `rmdir`.
   - _Update_: change what was asked, and keep the rest.
   - _Close_: write what came out under "Result", the decision or the change, with its evidence. Set `status: done`, and remove the claim.
   - _Drop_: set `status: dropped`, say why under "Result", and remove the claim.

   Set `updated` each time. Done when the file and the claim agree.
3. In an issue tracker, use its own parts: set the assignee to claim, and remove it to release. Close with the result as the last comment. Check the assignee first, and take no issue from somebody else. Do only what was asked, since each change notifies people. Done when the issue shows the new state.
4. If the Ticket exists as a file and as an issue, change both. Done when they agree.
5. Follow [the secrets rule](references/secrets.md) in what you write. Give back the Ticket with its path or link, its new state, and the Tickets that became ready. Done when the result is given.
