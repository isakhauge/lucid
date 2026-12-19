---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning should we rewrite our nightly backup script in Go or in Rust? It is 80 lines of Bash, has not failed in three years, and nobody has asked for a change. The criteria are: backups stay reliable (must-have), and hours of work for the team; they are confirmed.
