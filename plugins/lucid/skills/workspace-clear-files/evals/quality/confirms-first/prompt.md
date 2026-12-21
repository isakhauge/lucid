---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture: .lucid/missions/offline-sync/plan.md, with "status: open" in its frontmatter, and .lucid/missions/pricing/map.md, with "status: done". Then run /lucid:workspace all
