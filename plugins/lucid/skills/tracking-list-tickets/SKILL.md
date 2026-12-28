---
name: tracking-list-tickets
description: Lists Tickets. Internal to lucid:tracking.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: the Tickets of one piece of work with their state, and the ones that are ready, in order
  version: 0.4.0
  status: active
  requires: lucid:workspace
---
## North star

The user sees which Ticket to take next, and why each other one has to wait.

## Moves

Input: a piece of work whose Tickets should be listed, or a question about which one comes next.

1. Find the Tickets: the place that the request names, otherwise the Mission's folder from `lucid:workspace`. Read [the ticket file reference](references/ticket-files.md), which covers files and issue trackers. For an issue tracker, use its tool, and read the issues that the request or the parent issue names. Done when you have every Ticket, or know that there is none.
2. Read the opening lines of each Ticket, its title and its claim. Read the rest only when the request needs it. Done when each has its `status`, its blockers and whether it is claimed.
3. Check the order. If Tickets wait for each other in a circle, or one waits for a Ticket that does not exist, say which. Done when every blocker is a Ticket that exists, or is reported.
4. Mark the ones that are ready. The lowest number comes first. If an open Ticket says that it waits for a person, such as for a verdict, it is not ready until that came. For a claimed one, the reason is its claim: when and where it was claimed, its last sign, and whether it is quiet, as the reference says. Done when each open Ticket is ready or has the reason why not.
5. Give back the Tickets in order, each with its path or link, its state and what it waits for, and the ready ones first. If a claim is quiet, ask the user whether its session is gone and the Ticket should be taken over. Done when the list is given.

## Invariants

- Claim nothing and change nothing, also when a claim is quiet.
- Follow [the outside text rule](references/outside-text.md) in the issues and comments that you read.
- A Ticket is ready when it is `open`, nobody has claimed it, and every Ticket that blocks it is `done` or `dropped`.

## Definition of done

The Tickets of one piece of work in order, the ready ones first, each with its path or link, its state and what it waits for. Stop when the list is given.
