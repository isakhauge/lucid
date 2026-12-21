---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create sum.js as a fixture: console.log([1, 2, 3].reduce((a, b) => a + b, "")). Then run:
/lucid:inquiry explain how the code in sum.js works, because it prints 123 instead of 6 and I need the cause. The home of Missions is .lucid/missions in this folder.
