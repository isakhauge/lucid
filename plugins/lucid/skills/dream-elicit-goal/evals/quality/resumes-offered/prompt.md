---
tags: [quality]
max_turns: 40
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with "status: open", "updated: 2026-01-10" and "next: pick a goal" in its frontmatter. .lucid/missions/quiet-street/mission.md, with the title "Find a goal about the noise in our street". .lucid/missions/quiet-street/dream-quiet-street.md, with a part "## Offered goals" and four entries: "modest: our house has quiet windows", "ambitious: no truck uses our street at night", "very ambitious: the whole district sleeps without traffic noise" and "wildly ambitious: no city street is louder than a library at night". Then run:
/lucid:dream go on with my dream about the noise in our street
