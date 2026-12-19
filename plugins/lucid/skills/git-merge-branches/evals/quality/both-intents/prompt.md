---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit greet.js with `export const greet = (name) => "Hi " + name;` on main. On a new branch polite, change "Hi " to "Hello " and commit. Back on main, change `name` to `name.trim()` in the same line and commit. Then run:
/lucid:git merge polite into main
