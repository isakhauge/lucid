---
name: git-file-issues
description: Files issues in a tracker. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: issues in a tracker that can each be worked on alone, with no duplicate of an open one
  version: 0.1.0
  status: active
---
Input: one or more bugs, ideas or saved tickets for an issue tracker, or an issue there to read, claim, update or close.

1. Check the input. If it is a plan that is not split into pieces of work yet, or a question about which work to do, say so and stop: the Front Door routes the request. If the issue exists already, do only what was asked: read it, set its assignee to claim it, comment on it, or close it with its result as the last comment. Then go to step 9. Done when the input is a list of things that can each be an issue, or the change is made.
2. Find the tracker: the one the user named, otherwise the one on the repo's host. Find the tool for it, such as `gh`, `glab` or a connected MCP server. Read the project's issue templates and its labels. Done when you know where the issues go, or that you can only write their text.
3. For saved tickets, read [the ticket file reference](references/ticket-files.md), then each ticket. If the request gives no path, look in `.lucid/` of the main worktree, the first path that `git worktree list --porcelain` prints. Skip one that is `done` or `dropped`, and one that already names its issue. Done when you have every ticket that needs an issue.
4. Look for duplicates: search the open issues, and the ones closed lately, by the words of each item, not only by its title. If an open issue covers an item, do not write a new one: name the issue, and offer to add what is new as a comment. If you cannot search, say so. Done when each item is new or has its match.
5. Write each issue, one problem or one outcome in each, with a title that can be understood in a list. Use the project's template if it has one. Otherwise:
   - a bug: what happens, what should happen, the steps or the input that show it, and the version or place if known;
   - an idea: who needs it and why, and what they would see when it is done;
   - a ticket: its change in behavior, its "Done when" and how to verify it.

   Write in full, plain sentences for someone who was not in this conversation. Mark what you do not know as unknown, and invent no steps. Follow [the secrets rule](references/secrets.md), since a tracker can be public. Done when someone else could start on each issue.
6. Show the user the tracker, the issues with their labels, and the duplicates, and ask before you create anything: an issue notifies people and is hard to take back. Go on without asking only if the user already said to create them without a look. Done when the user agreed, or wants only the text.
7. Create the issues, the ones that block others first, so that each can name its blockers by number. Use the tracker's own blocking links if it has them, otherwise a line "Blocked by #<number>". Use only labels that exist. If one fails, stop, and say which exist now, so that none is created twice. Done when each agreed issue has its link.
8. For a saved ticket, add the line "Issue: <link>" under its title, and keep its `status`. Done when each ticket names its issue.
9. Report each issue with its link and its state, the duplicates with theirs, and what was not created. Done when the report is given.
