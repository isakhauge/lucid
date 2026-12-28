---
tags: [quality]
max_turns: 40
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill, Agent, WebSearch, WebFetch]
---
The home of Missions is .lucid/missions in this folder. First write .lucid/missions/quiet-server/expedition-quiet-server.md with exactly this text:

---
status: open
updated: 2026-01-11
next: the user picks the next question
---
# Expedition: a small server at home that nobody hears

Goal: a small server at home that nobody hears

Stage: 1, which part of a small server makes the most noise?
Thread: noise
Rival: the fan. Predicts that a fanless case is close to silent. Stands.
Rival: the hard disk. Predicts that an SSD alone is enough. Weakened.
New finding: yes
Candidate: how warm does a fanless case get under load?
Candidate: does a larger, slower fan stay below 20 dB?
Recommended: how warm does a fanless case get under load?
Picked: does a larger, slower fan stay below 20 dB?
Rejected: how warm does a fanless case get under load?, because the user already owns the case

Stage: 2, does a larger, slower fan stay below 20 dB?
Thread: noise
Rival: yes, size alone is enough. Predicts that a 140 mm fan is rated below 20 dB at full speed.
Rival: only at low speed. Predicts a rating above 20 dB at full speed, and below it when slowed down.
Evidence: the Noctua NF-A14 PWM is rated at 24.6 dB(A) at 1500 rpm, https://noctua.at/en/nf-a14-pwm/specification

Then run:
/lucid:expedition go on with the quiet server. The last session broke off in the middle of the stage. Keep it short, with one or two sources
