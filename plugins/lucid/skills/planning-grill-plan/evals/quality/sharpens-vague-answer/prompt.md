---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
The home of Missions is .lucid/missions in this folder. First create .lucid/missions/photo-app/plan.md as a fixture, with "status: open", "updated: 2026-01-10" and "next: how fast must the search be?" in its frontmatter, the title "Plan: photo app" and a part "## Goal" with "- 2026-01-10: Decided: people find a photo by a word. Why: albums do not work for them." and "- 2026-01-10: Open: how fast must the search be?". Then run:
/lucid:planning go on with questioning me on the photo app plan. My answer on the search: it must be fast
