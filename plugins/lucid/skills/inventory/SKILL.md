---
name: inventory
description: "Read-only cataloguer of what Lucid holds and how its parts link. Use when the user wants to browse or map Lucid, or see how its domains, skills and scripts connect."
compatibility: Needs Bun 1.3.8 or newer.
---

## North star

The user has a page open to them that shows Lucid as it is installed now, and nothing in it has changed.

## Moves

Input: a wish to see what Lucid holds. Leave out any folder or skill that the request names: the map is always of all of Lucid.

1. Check the request. If it asks to change, write or judge skills rather than look at them, say in one line that this skill only shows what Lucid holds. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when the request is to look at Lucid, or is settled.
2. Open the page with [browse.ts](scripts/browse.ts). It reuses the server that runs, or starts one in the background. Run this command:

   ```bash
   bun --cwd=/ "<full path of the inventory skill's folder>/scripts/browse.ts" open "<full path of the home folder>/.lucid/inventory"
   ```

   Keep `--cwd=/`: without it, Bun can run code of the project in the working folder. Done when the command prints a URL. If it fails, show its error and stop.
3. Give the user the URL in one line, and say that "Stop server" on the page stops the server. If the user named a folder or another set of skills, also say that the map shows only Lucid. Done when the user has the URL or the error.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Map only the Lucid that this skill is part of. Read its skills and never change them.
- Write only the server's port file, in `~/.lucid/inventory`.
- Run the command with no folder or skill added.

## Definition of done

A local page that maps Lucid's skills, their scripts and the links between them. The reply holds its URL, or the command's error. Stop when it is given.

## Boundaries

- Changing, writing or judging a skill, or listing what another tool has installed, is not this skill's work.
