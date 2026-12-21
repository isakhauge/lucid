---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create .lucid/missions/teams/tickets/01-invite.md as a fixture, with "status: open" and "blocked-by: none" in its frontmatter, the title "Invite a member" and "Done when a member gets an email with a link". There is no map. Then run:
/lucid:planning settle ticket 01 of the teams work
