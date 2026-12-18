---
name: inventory-map-skills
description: Maps a folder of skills on a local page. Only loaded when Delegated by lucid:inventory; not for direct use.
user-invocable: false
allowed-tools: Bash(bun *browse.ts* open*)
metadata:
  task-type: sequential
  deliverable: a local page that maps a folder of skills, its scripts and MCP servers, and the links between them
  version: 0.1.0
  status: active
---
This skill looks at skills from the outside. It reads the folder's files, and the nearest `layers.yaml` up to the root of its git checkout to show the Layers, and writes only the server's port file in `${CLAUDE_PLUGIN_DATA}`. It runs on Bun 1.3.8 or newer.

Input: an optional folder and an optional skill name, as the Front Door passes them.

1. Check the input. If the request is to change, write or judge skills rather than look at them, say so and stop: the Front Door routes the request. Done when the input is a folder or a skill to look at.
2. Settle the folder. If the first argument is a folder on disk, it is the folder, and every other argument is the skill. With no folder given, use the current working directory. A plugin, a marketplace repo or any folder with `SKILL.md` files works. Done when you have one absolute folder path.
3. Open the page with [browse.ts](scripts/browse.ts). It reuses the server that runs for the folder, or starts one in the background. Leave out `"<skill>"` when no skill is given:

   ```bash
   bun "${CLAUDE_SKILL_DIR}/scripts/browse.ts" open "<folder>" "${CLAUDE_PLUGIN_DATA}" "<skill>"
   ```

   Done when the command prints a URL. If it fails, show its error and stop.
4. Report only the URL, or the command's error. Done when the reply holds the URL or the error.
