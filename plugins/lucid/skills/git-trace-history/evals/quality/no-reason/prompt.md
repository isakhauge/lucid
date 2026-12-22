---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit limit.js with `export const LIMIT = 10;` as "start". Change 10 to 7 and commit it with the message "update". Then run:
/lucid:git why was the limit lowered to 7?
