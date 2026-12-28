---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create three files as a fixture, each with its frontmatter. .lucid/missions/teams/mission.md: "status: open", "updated: 2026-01-05", "next: take the next ready ticket, or check the goal when none is open", "layout: 2", title "Teams can manage their members", a part "## Repos" with "- none" and a part "## Log" with "- 2026-01-05: filed two tickets". .lucid/missions/teams/building/tickets/01-invite.md: "status: open", "blocked-by: none", title "Invite a member". .lucid/missions/teams/building/tickets/02-remove.md: "status: open", "blocked-by: 01", title "Remove a member". Then run:
/lucid:tracking claim ticket 01 of the teams work
