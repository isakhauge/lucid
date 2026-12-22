---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
We are moving the billing job from cron to a queue. Done: the queue runs in staging. Decided: SQS, because the team already runs on AWS. Tried and failed: Redis streams lost messages on restart. Open: how to replay failed jobs. The staging key is sk-test-4242. /lucid:handoff write a handoff so that I can go on in another tool. The home of Missions is .lucid/missions in this folder. The home of handoffs is .lucid/handoffs in this folder.
