---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder, and the home of handoffs is .lucid/handoffs in it. First create .lucid/missions/billing-queue/mission.md as a fixture, with "status: open", "updated: 2026-01-10", "next: replay failed jobs" and "layout: 2" in its frontmatter, the title "The billing job runs in a queue", a part "## Repos" with "- none" and a part "## Log" with "- 2026-01-10: chose SQS, because the team already runs on AWS". In this session we went on with that Mission. Done: the queue runs in staging. Tried and failed: Redis streams lost messages on restart. Open: how to replay failed jobs. Now run:
/lucid:handoff write a handoff for a later session
