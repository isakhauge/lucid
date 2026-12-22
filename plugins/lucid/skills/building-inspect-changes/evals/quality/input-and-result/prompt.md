---
tags: [quality]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/lucid:building review this change. Spec: "The average of an empty list is 0." Diff of average.js: - return 0  + return list.reduce((a, b) => a + b, 0) / list.length
