---
name: atlas
description: Opens a local page that maps a folder of Claude Code skills, with every skill, script and MCP server grouped and the links between them. Use when the user wants to browse, explore or see how skills connect.
disable-model-invocation: true
argument-hint: "[folder] [skill]"
allowed-tools: Bash(bun *browse.ts* open*)
---
Atlas looks at skills from the outside. It reads the folder's files and writes only the server's port file in `${CLAUDE_PLUGIN_DATA}`. It runs on Bun 1.3.8 or newer.

Input: an optional folder and an optional skill name. If the first argument is a folder on disk, it is the folder. Every other argument is the skill.

1. Settle the folder. With no folder given, use the current working directory. A plugin, a marketplace repo or any folder with `SKILL.md` files works. Done when you have one absolute folder path.
2. Open the page with [browse.ts](scripts/browse.ts). It reuses the server that runs for the folder, or starts one in the background. Leave out `"<skill>"` when no skill is given:

   ```bash
   bun "${CLAUDE_SKILL_DIR}/scripts/browse.ts" open "<folder>" "${CLAUDE_PLUGIN_DATA}" "<skill>"
   ```

   Done when the command prints a URL. If it fails, show its error and stop.
3. Report in one line: the URL, and that "Stop server" on the page stops the server, as do 2 hours with no visit. Done when the user has the URL.
