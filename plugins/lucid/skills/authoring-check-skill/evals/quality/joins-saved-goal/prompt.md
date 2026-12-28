---
tags: [quality, repo]
max_turns: 40
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create .lucid/missions/sharper-critiques/mission.md as a fixture, with "status: open", "updated: 2026-01-10", "next: find out what is weak" and "layout: 2" in its frontmatter, the title "The critique skill finds the flaws that matter", a part "## Repos" with "- <the full path of this folder>, branch `main`" and a part "## Log" with "- 2026-01-10: opened". Then run:
/lucid:authoring check thinking-critique-idea; skip the paid Evals. We want it to spot real weaknesses in an idea, and go on tomorrow
