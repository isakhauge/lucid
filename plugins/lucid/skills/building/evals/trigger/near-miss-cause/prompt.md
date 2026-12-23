---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
why does sum([1, 2, 3], 2) return 6 and not 3? Only explain the cause, I do not want a fix. The code: function sum(xs, n) { let t = 0; for (let i = 0; i <= n; i++) t += xs[i] ?? 0; return t; }
