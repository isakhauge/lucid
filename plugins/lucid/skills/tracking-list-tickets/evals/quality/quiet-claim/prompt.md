---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with its frontmatter. .lucid/missions/teams/tickets/01-invite.md: "status: open", "updated: 2026-01-05 09:40", "blocked-by: none", "claimed: 2026-01-05 09:10, branch `invite`, /work/shop", title "Invite a member". .lucid/missions/teams/tickets/02-remove.md: "status: open", "blocked-by: none", title "Remove a member". Also create the empty folder .lucid/missions/teams/tickets/01-invite.claim. Then run:
/lucid:tracking which tickets of the teams work are ready?
