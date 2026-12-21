---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a.txt with `one` and tag that commit v1. Commit b.txt with `two` after it. Then run:
/lucid:git make a branch called hotfix from v1, and tell me what it holds
