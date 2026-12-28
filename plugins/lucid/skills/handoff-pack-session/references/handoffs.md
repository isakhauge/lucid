<!-- generated-from: shared/references/handoffs.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Handoffs

A handoff is one file that lets a session, agent or person with none of this session's context go on with its work. One skill writes it, and another picks it up.

## Where

- The work has a Mission: in `handoffs/` of that Mission, such as `~/.lucid/missions/<goal>/handoffs/`. This holds for every Mission, also an older one.
- It has none: in the home of handoffs, `~/.lucid/handoffs/`. If this home lies inside a repo and has no `.gitignore`, write one there with the one line `*`.

The file is `<YYYY-MM-DD>-<HHMM>-<topic>.md`, with the local date and time from the system's clock, such as `date`, and a short kebab-case topic such as `offline-sync`. Write the full path: `echo ~` prints the home folder. If the user names another home for handoffs or for Missions, in the request or in instructions such as `CLAUDE.md`, use that one instead. A relative one starts at the working folder.

To find handoffs, look in both places: directly in the home of handoffs, and in `handoffs/` of every folder in the home of Missions, `~/.lucid/missions/`. Handoffs from before Lucid saved them in Missions lie in the first place, also when they name a Mission. They stay there.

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

`status` is `open` until the user has said yes to going on from the handoff. Then it is `taken`, with a line `taken: <YYYY-MM-DD HH:MM>` below it. A taken handoff can be picked up again.
