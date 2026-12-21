---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with "status: open", "updated: 2026-01-10" and "next: ask about conflicts and the first release" in its frontmatter. .lucid/missions/offline-notes/mission.md, with the title "The notes app works offline", a part "## Repos" with "- No repo" and a part "## Log" with "- 2026-01-10: first round of questions, see plan.md". .lucid/missions/offline-notes/plan.md, with the title "Plan: offline notes", a part "## Decisions" with the entry "- 2026-01-10: Decided: notes sync when the app starts. Why: it is the simplest. Rejected: sync on every change, because it drains the battery." and the entries "- 2026-01-10: Open: who wins when two devices changed the same note?" and "- 2026-01-10: Open: what is in the first release?". Then run:
/lucid:planning go on with questioning me on the offline notes plan. You asked me two questions, and here are my answers. Conflicts: you offered the last change wins, keep both copies, or ask the user. I take keep both copies, because nobody may lose a text. First release: you offered text only, or text and images. I take text only. And I change my mind on an earlier point: notes sync on every change after all, because people switch devices within minutes.
