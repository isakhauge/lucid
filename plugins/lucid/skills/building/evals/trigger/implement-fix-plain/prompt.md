---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
last([1, 2, 3]) returns undefined because it reads xs[xs.length]. Fix that bug in list.js: function last(xs) { return xs[xs.length]; }
