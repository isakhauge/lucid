<!-- generated-from: shared/references/ticket-files.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Ticket files

Each ticket is one Workflow File of its own, so that sessions in different worktrees can work at the same time without overwriting each other.

## Where

In the folder of the Mission, `~/.lucid/missions/<goal>/` unless the user names another home:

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

The claim on a ticket is an empty folder `<NN>-<slug>.claim` next to its file. While it exists, one session works on the ticket.

A ticket that lives in an issue tracker uses the tracker's own parts instead: its assignee is the claim, its blocking links are `blocked-by`, and its closing comment is the result.
