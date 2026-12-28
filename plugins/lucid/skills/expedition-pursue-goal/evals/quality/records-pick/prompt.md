---
tags: [quality]
max_turns: 40
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill, Agent, WebSearch, WebFetch]
---
The home of Missions is .lucid/missions in this folder. First write .lucid/missions/quiet-server/expedition-quiet-server.md with exactly this text:

---
status: open
updated: 2026-01-10
next: the user picks the next question
---
# Expedition: a small server at home that nobody hears

Goal: a small server at home that nobody hears

Stage: 1, which part of a small server makes the most noise?
Rival: the fan. Predicts that a fanless case is close to silent.
Rival: the hard disk. Predicts that an SSD alone is enough.
Finding: small fans dominate; the disk is heard only when the fan is off.
New finding: yes
Candidate: how warm does a fanless case get under load?
Candidate: does a larger, slower fan stay below 20 dB?
Recommended: how warm does a fanless case get under load?

Then run:
/lucid:expedition go on with the quiet server. I pick the larger, slower fan, because I already own the case. Keep the stage short, with one or two sources
