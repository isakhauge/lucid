---
tags: [quality]
max_turns: 80
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill, WebSearch, WebFetch]
disallowed_tools: [Agent, TaskStop]
---
/lucid:expedition the goal: decide whether a small web service can turn off TLS 1.0 and 1.1 without cutting off users. Keep the stage short, with a few primary sources. The home of Missions is .lucid/missions in this folder. Name the Mission `tls-cutoff` and its log `expedition-tls-cutoff.md`.
