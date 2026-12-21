---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with "status: done" in its frontmatter: .lucid/missions/offline-sync/plan.md and .lucid/missions/pricing/map.md. Then run:
/lucid:workspace clear the Mission onboarding
