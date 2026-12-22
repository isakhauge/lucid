---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit rate.js with `export const RATE = 10;` as "add the rate". Change 10 to 25 and commit it with the message "raise the rate, the supplier changed its price". Then run:
/lucid:git why is the rate 25?
