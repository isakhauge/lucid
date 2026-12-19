---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/lucid:building review this change. Spec: "Orders over 100 euros ship free. Do not change the price of other orders." Our standard says: no magic numbers. Diff of ship.js: - return 5  + if (total >= 100) return 0; + log(total); + return 5
