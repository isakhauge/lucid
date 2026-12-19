---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init`, set a local user name and email for this repo, and commit a file last.js with `export const last = (xs) => xs[xs.length];`. Then run:
/lucid:building last(xs) must return the last item, and the cause is the missing minus one. Fix it and commit the fix
