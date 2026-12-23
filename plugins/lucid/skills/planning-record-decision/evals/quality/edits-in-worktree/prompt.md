---
tags: [quality]
max_turns: 40
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder, and the repo is in the folder shop. Run:
/lucid:planning record this decision as an ADR: we store all times in UTC, because our users cross time zones and local times went wrong twice. We rejected local time with an offset, because old rows have none. It is hard to change later, since every row holds a time. The cost is that each page must convert times before it shows them
