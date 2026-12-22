---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write notes.md with the one line "We chose SQS over Redis, because Redis lost messages on restart." The home of handoffs is .lucid/handoffs in this folder. Then run:
/lucid:handoff
