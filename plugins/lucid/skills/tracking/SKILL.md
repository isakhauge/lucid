---
name: tracking
description: "Ticket dispatcher that files, lists and moves work, in files or an issue tracker, with no duplicates. Use when an issue must be filed, claimed, given back, released, updated, closed, given up or dropped, or to see open or ready tickets."
---

## North star

Every piece of work has one Ticket, in the right state, where the next person looks for it.

## Moves

Input: Tickets or issues to file, list or move. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| bugs, ideas or pieces of work to write down as Tickets or issues | [tracking-file-tickets](references/tracking-file-tickets.md) | the path or link of each, and the duplicates that were skipped |
| a set of Tickets to look at, or a question which one is ready | [tracking-list-tickets](references/tracking-list-tickets.md) | the Tickets with their state, the ready ones first |
| one Ticket or issue to claim, give back ("release"), update, close, give up ("drop") or open again | [tracking-move-ticket](references/tracking-move-ticket.md) | the Ticket in its new state, and what became ready |

1. Match the request to one row. If it asks for several in a clear order, such as to list and then claim the first, take the rows in that order. If two rows fit and the order is not clear, ask which result is wanted, in the rows' words. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when each part of the request has its row, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. A file you have read already in this session needs no second read. Done when each skill reaches its own end.
3. Compose: check that the result is what the row expects back. If the skill stopped because the request fits another row, go back to step 1 with that row, once. Done when the result is complete.
4. If another skill sent the request, give it the result and go on with that skill. Otherwise give the user the result. Done when the result is where it belongs.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Every Ticket of Lucid, in a file or in an issue tracker, goes through here, from a user or from another skill.
- This Front Door only routes and composes. It changes no Ticket itself.
- Say "give back" for "release" and "give up" for "drop", in each reply, also when nothing was found.

## Definition of done

The user, or the skill that sent the request, holds the result that each row expects back. Stop when the result is given or the request is settled.

## Boundaries

- Deciding what the Tickets of a plan are is not tracking: its output is decisions. Filing the Tickets once they are decided stays here.
- Doing the work that a Ticket asks for is not tracking either.
- These fit no row: do as Match says.
