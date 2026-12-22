---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create files as a fixture. .lucid/missions/launch/map.md, with "status: open" in its frontmatter, the destination "we sell in Japan", an empty part "Decisions so far", a part "Not yet specified" with "- how we handle returns, once we know who ships" and an empty part "Out of scope". .lucid/missions/launch/decisions/01-price-page.md, with "status: open", "blocked-by: none", "Type: prototype" and the question "Does a price page in yen and euros side by side confuse people?". Then run:
/lucid:planning take the next ticket of the launch map
