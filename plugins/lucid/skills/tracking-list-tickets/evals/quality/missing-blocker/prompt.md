---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create one file as a fixture: .lucid/missions/teams/tickets/02-remove.md, with "status: open" and "blocked-by: 07" in its frontmatter and the title "Remove a member". Then run:
/lucid:tracking what is ready in the teams work?
