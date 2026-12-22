---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit .github/pull_request_template.md with the three headings `## Why`, `## How to test` and `## Rollback`, and greet.js with `export const greet = (n) => "Hi " + n;`. On a new branch polite, change "Hi " to "Hello " and commit it. Then run:
/lucid:git write the pull request text for this branch, but do not push or open it
