---
name: inventory-map-skills
description: Maps Lucid's skills. Internal to lucid:inventory.
user-invocable: false
allowed-tools: Bash(bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/browse.ts" open "${CLAUDE_PLUGIN_DATA}")
metadata:
  task-type: sequential
  deliverable: a local page that maps Lucid's skills, their scripts and MCP servers, and the links between them
  version: 0.5.1
  status: active
---
## North star

The user has a page open to them that shows Lucid as it is installed now.

## Moves

Input: none. Leave out any folder or skill that the request names.

1. Open the page with [browse.ts](scripts/browse.ts). It reuses the server that runs, or starts one in the background. Run this command:

   ```bash
   bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/browse.ts" open "${CLAUDE_PLUGIN_DATA}"
   ```

   Keep `--cwd=/`: without it, Bun can run code of the project in the working folder.

   Done when the command prints a URL. If it fails, show its error and stop.
2. Report only the URL, or the command's error. Done when the reply holds the URL or the error.

## Invariants

- Map only the installed Lucid plugin that this skill is part of.
- Write only the server's port file in `${CLAUDE_PLUGIN_DATA}`.
- Run the command as it is, with no folder or skill added.
- It runs on Bun 1.3.8 or newer.

## Definition of done

A local page that maps Lucid's skills, their scripts and MCP servers, and the links between them. The reply holds only its URL, or the command's error. Stop when it is given.
