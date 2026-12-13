---
name: authoring-explore-skills
description: Explores a folder of Claude Code skills on a local page that groups every skill, script and MCP server and maps how they link. Not for how code works, see inquiry-explore-codebase.
disable-model-invocation: true
argument-hint: "[folder] [skill]"
allowed-tools: Bash(bun *browse.ts* open*)
metadata:
  domain: authoring
  task-type: sequential
  deliverable: a local page that maps a folder of skills and how they link
  version: 0.1.0
  status: active
---
This skill reads the folder's files and writes only the server's port file in `${CLAUDE_PLUGIN_DATA}`. It runs on Bun 1.3.8 or newer.

Input: an optional folder and an optional skill name. If the first argument is a folder on disk, it is the folder. Every other argument is the skill.

1. Settle the folder. With no folder given, use `${CLAUDE_PLUGIN_ROOT}`, which is this plugin. Done when you have one absolute folder path.
2. Open the page with [browse.ts](scripts/browse.ts). It reuses the server that runs for the folder, or starts one in the background. Leave out `"<skill>"` when no skill is given:

   ```bash
   bun "${CLAUDE_SKILL_DIR}/scripts/browse.ts" open "<folder>" "${CLAUDE_PLUGIN_DATA}" "<skill>"
   ```

   Done when the command prints a URL. If it fails, show its error and stop.
3. Report in one line: the URL, and that "Stop server" on the page stops the server, as do 2 hours with no visit. Done when the user has the URL.
