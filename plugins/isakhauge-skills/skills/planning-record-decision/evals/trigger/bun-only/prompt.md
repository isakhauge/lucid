---
tags: [trigger, repo]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/isakhauge-skills:planning-record-decision we decided that the Harness runs on Bun only, not on Node, because it relies on Bun.YAML and bun:sqlite, and that is hard to undo once rules depend on it
