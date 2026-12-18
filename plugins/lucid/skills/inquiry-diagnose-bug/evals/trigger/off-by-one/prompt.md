---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/isakhauge-skills:inquiry-diagnose-bug sum(xs, n) should add the first n items, but sum([1, 2, 3], 2) returns 6, not 3. The code: function sum(xs, n) { let t = 0; for (let i = 0; i <= n; i++) t += xs[i] ?? 0; return t; }
