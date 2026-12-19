---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture. .lucid/missions/launch/map.md, with "status: open" in its frontmatter, the destination "we sell in Japan", and empty parts "Decisions so far", "Not yet specified" and "Out of scope". .lucid/missions/launch/decisions/01-currency.md, with "status: open", "blocked-by: none", "Type: grilling" and the question "Which currencies do we charge in?". Then run /lucid:planning take the next ticket of the launch map
