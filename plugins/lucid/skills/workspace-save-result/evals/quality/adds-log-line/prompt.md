---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create .lucid/missions/new-menu/mission.md as a fixture, with "status: open", "updated: 2026-01-10" and "next: ask the printer" in its frontmatter, the title "The cafe has a new menu", a part "## Repos" with "- none" and a part "## Log" with "- 2026-01-10: chose two pages". Then run:
/lucid:workspace save as research-printer.md for the Mission new-menu, it is complete: the printer needs PDF files with 3 mm bleed. Next we choose the font
