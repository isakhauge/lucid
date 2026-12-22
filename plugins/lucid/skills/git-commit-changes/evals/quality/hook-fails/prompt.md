---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a file a.txt. Then write an executable .git/hooks/pre-commit that prints `lint: missing license header in b.js` and exits with 1. Add b.js with `export const b = 1;` and leave it uncommitted. Then run:
/lucid:git commit b.js
