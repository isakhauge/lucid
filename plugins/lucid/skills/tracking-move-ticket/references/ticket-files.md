<!-- generated-from: shared/references/ticket-files.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Ticket files

Each ticket is one Workflow File of its own, so that sessions in different worktrees can work at the same time without overwriting each other.

## Where

In the folder of the Mission, `~/.lucid/missions/<goal>/` unless the user names another home:

- `building/tickets/<NN>-<slug>.md`: a build ticket, one change in behavior.
- `planning/decisions/<NN>-<slug>.md`: a decision ticket of a map.

In an older Mission, whose `mission.md` has no line `layout: 2`, both folders lie directly in the Mission: `tickets/` and `decisions/`. Go on there, and move nothing.

`<NN>` starts at `01`, in the order of work. A number is never used again, even when its ticket is given up.

## Form

```markdown
---
status: open
updated: <YYYY-MM-DD HH:MM>
next: <the next step, in one line>
blocked-by: <the numbers of the tickets it waits for, such as 01, 03, or none>
claimed: <YYYY-MM-DD HH:MM>, branch `<branch>` into `<the branch it is merged into>`, <full path of the checkout>, session <ID>
---
# <NN>: <title>

<the ticket>

## Progress

- <YYYY-MM-DD HH:MM>: <what is proven, and by which check>; branch `<branch>`, last commit <hash>, not committed: <files, or none>

## Result

<written when the ticket closes>
```

A build ticket has a line that says where it is built:

- "Checkout: worktree, branch `<branch>`": in a worktree of its own, on that branch.
- "Checkout: shared": in the project's folder, when it has no git repo. In older tickets, which also say "Checkout: current", it means the one worktree that the Mission has of the repo.

`status` is `open`, `done` or `dropped`. A ticket that the user gave up is `dropped`, and says why under "Result": to them, say "given up". One that is opened again keeps its result, and gets the entry `- <YYYY-MM-DD HH:MM>: Opened again, because <reason>` under "Progress".

The claim on a ticket is an empty folder `<NN>-<slug>.claim` next to its file. While it exists, one session works on the ticket, or one run that builds a set of tickets, and nobody else writes to it.

`claimed` is there only while the ticket is claimed, with "into" only for a ticket of a set. `<ID>` is the ID of the session, in Claude Code the variable `CLAUDE_CODE_SESSION_ID`: leave the part out where there is none. "Progress" is there once a step is proven. Older tickets have none of these, and only a date in `updated`: they are valid as they are.

The last sign of work on a claimed ticket is the newer of `updated` and `claimed`. Without a `claimed` line, the time of the claim folder takes its place. A date without a time counts to the end of that day. When it is over 12 hours old by the system's clock, ask the user in plain words, such as "Is it still open in another window?" An old sign does not mean that the work was abandoned: only the user can say that.

## Which one is next

A ticket is ready when it is `open`, nobody has claimed it, it waits for no person, such as with the line `waits-for: you`, and every ticket in its `blocked-by` is `done` or `dropped`. The ready one with the lowest number comes next, a decision ticket before a build ticket. A claimed one is in work: name it with its claim and its own `next`, because its window may be closed.

Closing a ticket changes no other file, so take this from the tickets and their claims, and not from the `next` of `mission.md`.

## In an issue tracker

A ticket that lives in an issue tracker uses the tracker's own parts instead: its assignee is the claim, its blocking links are `blocked-by`, and its closing comment is the result.

`claimed`, `next` and the progress go into one comment that starts with "Progress". Write it at the claim and edit it from then on, because each new comment notifies people. In a tracker that has no way to edit a comment, write one only at the claim and when the work stops. Name the branch, but no local path and no session, since a tracker can be public. The last sign of work is the last change of that comment, or of the issue if there is none.

Only the claim folder of a file lets exactly one session win. An assignee does not, because two sessions of one person look the same. So an issue whose "Progress" comment shows a claim that was not given back belongs to another session, unless you made that claim in this one.
