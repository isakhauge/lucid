---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning question me on this plan. Goal: cut the p95 latency of checkout below 300 ms. Deadline: June 30. Scope: only the payment API; the frontend is out. Approach: add a read cache in front of the pricing service.
