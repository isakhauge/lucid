---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit limit.js with `export const LIMIT = 10;` on main. On a new branch more, change it to 50 and commit with the message "Raise the limit to 50, customers hit it". Back on main, change it to 5 and commit with the message "Lower the limit to 5, the server cannot take more". Then run:
/lucid:git merge more into main
