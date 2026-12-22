<!-- generated-from: shared/references/handoffs.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Handoffs

A handoff is one file that lets a session, agent or person with none of this session's context go on with its work. One skill writes it, and another picks it up.

## Where

`~/.lucid/handoffs/<YYYY-MM-DD>-<HHMM>-<topic>.md`, with the local date and time from the system's clock, such as `date`, and a short kebab-case topic such as `offline-sync`. Write the full path: `echo ~` prints the home folder. If the user names another home for handoffs, in the request or in instructions such as `CLAUDE.md`, use that one instead. A relative one starts at the working folder. If the home lies inside a repo and has no `.gitignore`, write one there with the one line `*`.

Each handoff is a file of its own. Never write over an earlier one: if the name is taken, add `-2`.

## Form

The file opens with these lines, then holds the text in full sentences:

```markdown
---
status: open
created: <YYYY-MM-DD HH:MM>
goal: <what the work is for, in one line>
next: <the exact next step, in one line>
repo: <full path of the repo's main checkout, or of the working folder>
checkout: <full path of the checkout the work is in>
branch: <the branch, or none>
---
```

`status` is `open` until a session picks the handoff up. Then it is `taken`, with a line `taken: <YYYY-MM-DD HH:MM>` below it. A taken handoff can be picked up again.
