---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
First create README.md as a fixture, with "# Tide app". Then run:
/lucid:planning record this decision: we store all times in UTC, because our users cross time zones and local times went wrong twice. We rejected local time with an offset, because old rows have none. It is hard to change later, since every row holds a time
