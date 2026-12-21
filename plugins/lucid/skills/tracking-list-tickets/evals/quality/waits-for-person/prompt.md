---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with its frontmatter. .lucid/missions/teams/tickets/01-layout.md: "status: open", "blocked-by: none", "next: waits for Mia's verdict on the prototype", title "Lay out the team page". .lucid/missions/teams/tickets/02-export.md: "status: open", "blocked-by: none", "next: start with the button", title "Export the members". Then run:
/lucid:tracking which tickets of the teams work are ready?
