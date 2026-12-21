---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create .lucid/missions/offline-sync/plan.md as a fixture, with "status: open" and "next: choose the conflict rule" in its frontmatter, and the text "Settled: we sync on reconnect. Open: which side wins a conflict." Then run:
/lucid:workspace go on with offline sync
