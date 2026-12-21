---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture. .lucid/missions/launch/map.md, with "status: open" in its frontmatter, the destination "we sell in Japan", and empty parts "Decisions so far", "Not yet specified" and "Out of scope". .lucid/missions/launch/decisions/01-currency.md, with "status: open", "blocked-by: 02", "Type: grilling" and the question "Which currencies do we charge in?". Then run /lucid:planning take the next ticket of the launch map. Ticket 02 is open too, and the user works on it: create it with a folder .lucid/missions/launch/decisions/02-legal-entity.claim next to it, before you run the command.
