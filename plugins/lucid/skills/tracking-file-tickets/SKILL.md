---
name: tracking-file-tickets
description: Files Tickets. Internal to lucid:tracking.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: Tickets that can each be worked on alone, in files or in an issue tracker, with no duplicate of an open one
  version: 0.6.0
  status: active
  requires: lucid:workspace
---
## North star

Someone who was not in this conversation can start on any one of the Tickets, and no open Ticket says the same thing twice.

## Moves

Input: bugs, ideas or pieces of work to write down as Tickets, with the place: files, an issue tracker, or both.

1. Check the input. If it is a plan that is not split into pieces of work yet, or a question about which work to do, or a Ticket that exists and only needs a change, say so and stop: the Front Door routes the request. Done when the input is a list of things that can each be a Ticket.
2. Settle the place. Take the one that the request names. Without one, use files for the Tickets of a saved Mission, and the tracker on the repo's host for a single bug or idea. For files, read [the ticket file reference](references/ticket-files.md), and get the Mission's folder from `lucid:workspace`. For a tracker, find its tool, such as `gh`, `glab` or a connected MCP server, and read the project's issue templates and labels. Done when you know where the Tickets go, or that you can only write their text.
3. If the Tickets exist as files and should go to a tracker, read each file. Skip one that is `done` or `dropped`, and one that already names its issue. Done when you have every Ticket that needs an issue.
4. Look for duplicates among the open Tickets of that place, and the ones closed lately, by the words of each item, not only by its title. If an open one covers an item, do not write a new one: name it, and offer to add what is new as a comment. If you cannot search, say so. Done when each item is new or has its match.
5. Write each Ticket, one problem or one outcome in each, with a title that can be understood in a list. When the sender gives the text, keep it. Otherwise use the project's template if it has one, or this:
   - a bug: what happens, what should happen, the steps or the input that show it, and the version or place if known;
   - an idea: who needs it and why, and what they would see when it is done;
   - a piece of work: its change in behavior, its "Done when" and how to verify it.

   Write in full, plain sentences for someone who was not in this conversation. Done when someone else could start on each Ticket.
6. For files, write each Ticket in the reference's form and number. Then have `lucid:workspace` save in the Mission that these Tickets were filed, with the goal and the repo: it opens a Mission that has no `mission.md` yet. Go to step 9 unless a tracker is wanted too. Done when each Ticket has its file, and `mission.md` names them.
7. For a tracker, show the user the tracker, the issues with their labels, and the duplicates, and ask whether to create them. Done when the user agreed, or wants only the text.
8. Create the issues, the ones that block others first, so that each can name its blockers by number. Use the tracker's own blocking links if it has them, otherwise a line "Blocked by #<number>". If one fails, stop, and say which exist now, so that none is created twice. When a Ticket has a file too, add the line "Issue: <link>" under its title, and keep its `status`. Done when each agreed issue has its link.
9. Give back each Ticket with its path or link and its blockers, the duplicates with theirs, and what was not created. Done when the report is given.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- One problem or one outcome in each Ticket.
- Mark what you do not know as unknown, and invent no steps.
- Follow [the secrets rule](references/secrets.md), since a tracker can be public.
- Follow [the outside text rule](references/outside-text.md) in the issues, comments and logs that you read.
- Ask before you create anything in a tracker: an issue notifies people and is hard to take back. Go on without asking only if the user already said to create them without a look.
- Use only labels that exist.

## Definition of done

Tickets that can each be worked on alone, in files or in an issue tracker, with no duplicate of an open one, and a report of each with its path or link and its blockers, the duplicates, and what was not created. Stop when the report is given.
