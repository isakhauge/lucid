---
name: inventory-map-skills
description: Maps Lucid's skills on a local page. Only loaded when Delegated by lucid:inventory; not for direct use.
user-invocable: false
allowed-tools: Bash(bun *browse.ts* open*)
metadata:
  task-type: sequential
  deliverable: a local page that maps Lucid's skills, their scripts and MCP servers, and the links between them
  version: 0.1.0
  status: active
---
This skill looks at Lucid's skills from the outside. It always maps the installed Lucid plugin that it is part of, takes no input, and writes only the server's port file in `${CLAUDE_PLUGIN_DATA}`. It runs on Bun 1.3.8 or newer.

1. Open the page with [browse.ts](scripts/browse.ts). It reuses the server that runs, or starts one in the background. Run the command as it is, with no folder or skill added:

   ```bash
   bun "${CLAUDE_SKILL_DIR}/scripts/browse.ts" open "${CLAUDE_PLUGIN_DATA}"
   ```

   Done when the command prints a URL. If it fails, show its error and stop.
2. Report only the URL, or the command's error. Done when the reply holds the URL or the error.
