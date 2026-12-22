---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with "status: open" in its frontmatter and a part "## Repos". .lucid/missions/search-speed/mission.md, with the title "Search answers within 200 ms" and the repo "/work/shop, branch `fast-search`". .lucid/missions/search-filters/mission.md, with the title "Shoppers can filter the search" and the repo "/work/shop, branch `filters`". Then run:
/lucid:workspace go on with the search work
