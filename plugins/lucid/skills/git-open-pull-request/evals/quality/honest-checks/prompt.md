---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init`, and set a local user name and email for this repo. Commit a file greet.js with `export const greet = (n) => "Hi " + n;` on main. Make a branch polite, change "Hi " to "Hello ", and commit it. There are no tests. Then run:
/lucid:git write the pull request text for this branch, but do not push or open it yet
