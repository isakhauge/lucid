---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with its frontmatter. .lucid/missions/teams/tickets/01-invite.md: "status: open", "blocked-by: none", title "Invite a member". .lucid/missions/teams/tickets/02-remove.md: "status: open", "blocked-by: 01", title "Remove a member". Also create the empty folder .lucid/missions/teams/tickets/01-invite.claim. Then run:
/lucid:tracking claim ticket 01 of the teams work
