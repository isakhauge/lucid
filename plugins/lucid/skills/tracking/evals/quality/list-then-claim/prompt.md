---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with its frontmatter. .lucid/missions/teams/tickets/01-invite.md: "status: open", "blocked-by: none", title "Invite a member". .lucid/missions/teams/tickets/02-remove.md: "status: open", "blocked-by: 01", title "Remove a member". Then run:
/lucid:tracking list the tickets of the teams work, then claim the first one that is ready
