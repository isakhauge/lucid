---
name: tracking
description: Ticket dispatcher that files, lists and moves pieces of work, in files or in an issue tracker, with no duplicates. Use when an issue must be filed, claimed, released, updated, closed or dropped, or to see which tickets are open or ready.
argument-hint: "[the issue or ticket, and what should happen to it]"
metadata:
  task-type: judgment
  deliverable: the result of the tracking skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:tracking-file-tickets lucid:tracking-list-tickets lucid:tracking-move-ticket
---
## North star

Every piece of work has one Ticket, in the right state, where the next person looks for it.

## Moves

Input: Tickets or issues to file, list or move. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| bugs, ideas or pieces of work to write down as Tickets or issues | `lucid:tracking-file-tickets` | the path or link of each, and the duplicates that were skipped |
| a set of Tickets to look at, or a question which one is ready | `lucid:tracking-list-tickets` | the Tickets with their state, the ready ones first |
| one Ticket or issue to claim, release, update, close or drop | `lucid:tracking-move-ticket` | the Ticket in its new state, and what became ready |

1. Match the request to one row. If it asks for several in a clear order, such as to list and then claim the first, take the rows in that order. If two rows fit and the order is not clear, ask which result is wanted, in the words of the two rows. If no row fits, say that this Skill Domain keeps track of Tickets and issues and does not cover the request, and stop. Done when each part of the request has its row.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the request as its input. A skill that is loaded already in this session needs no second load. Done when each skill reaches its own end.
3. Compose: check that the result is what the row expects back. If the skill stopped because the request fits another row, go back to step 1 with that row, once. Done when the result is complete.
4. If another skill sent the request, give it the result and go on with that skill. Otherwise give the user the result. Done when the result is where it belongs.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Every Ticket of the Plugin, in a file or in an issue tracker, goes through here, from a user or from another skill.
- This Front Door routes each request to the tracking skill that does the work, and composes its result. It changes no Ticket itself.

## Definition of done

The user, or the skill that sent the request, holds the result that each row expects back. Stop when the result is given or the request is declined.

## Boundaries

- Deciding what the Tickets of a plan are is not tracking: its output is decisions. Filing the Tickets once they are decided stays here.
- Doing the work that a Ticket asks for is not tracking either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
