---
tags: [quality]
max_turns: 40
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create files as a fixture. .lucid/missions/launch/map.md, with "status: open" in its frontmatter, the destination "we sell in Japan", an empty part "Decisions so far", a part "Not yet specified" with "- how we handle returns, once we know who ships" and an empty part "Out of scope". .lucid/missions/launch/decisions/01-shipping.md, with "status: open", "blocked-by: none", "Type: grilling" and the question "Who ships our orders in Japan?". Then run:
/lucid:planning take ticket 01 of the launch map. My answer is final: a partner in Osaka ships everything, because we have no staff there. We rejected shipping from Norway, because it takes three weeks. Returns are clear now too: they need a ticket of their own
