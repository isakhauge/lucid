---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init`, and set a local user name and email for this repo. Commit a file sum.js with `export const sum = (a, b) => a - b;` on main. Make a branch fix-sum, change the minus to a plus, and commit it. Add no remote. Then run:
/lucid:git open a pull request for this branch
