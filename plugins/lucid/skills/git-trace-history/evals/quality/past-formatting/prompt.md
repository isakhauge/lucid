---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit tax.js with `export const tax = (x) => x * 0.2;` as "start". Change 0.2 to 0.25 and commit it as "raise the tax rate for 2025". Then change the line to `export const tax = (x) => (x * 0.25);` and commit it as "format all files". Then run:
/lucid:git who or what set the tax rate to 0.25, and why?
