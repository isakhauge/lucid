<!-- generated-from: shared/references/ticket-files.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Ticket files

Each ticket is one Workflow File of its own, so that sessions in different worktrees can work at the same time without overwriting each other.

## Where

In the workflow's folder, `.lucid/<workflow>/`:

- `tickets/<NN>-<slug>.md`: a build ticket, one change in behavior.
- `decisions/<NN>-<slug>.md`: a decision ticket of a map.

`<NN>` starts at `01`, in the order of work. A number is never used again, even when its ticket is dropped.

## Form

```markdown
---
status: open
updated: <YYYY-MM-DD>
next: <the next step, in one line>
blocked-by: <the numbers of the tickets it waits for, such as 01, 03, or none>
---
# <NN>: <title>

<the ticket>

## Result

<written when the ticket closes>
```

`status` is `open`, `done` or `dropped`. A dropped ticket says why under "Result".

## Ready

A ticket is ready when it is `open`, nobody has claimed it, and every ticket in its `blocked-by` is `done` or `dropped`. Take the ready ticket with the lowest number first.

## Claim

1. Before any work on a ticket, run `mkdir <NN>-<slug>.claim` next to its file, without `-p`. The command fails when the folder exists, so only one session can win.
2. If it fails, another session has the ticket: take the next ready one. If the user says that session is gone, remove the empty folder with `rmdir` and claim again.
3. Read the ticket again after the claim, because it may have changed.

## Close

1. Write what came out under "Result": the decision or the change, with its evidence.
2. Set `status` and `updated`.
3. Remove the claim with `rmdir`. Do the same when you stop before the ticket is done, and leave `status: open` with a `next` that says where to go on.

A ticket that lives in an issue tracker uses the tracker's own parts instead: its assignee is the claim, its blocking links are `blocked-by`, and its closing comment is the result.
