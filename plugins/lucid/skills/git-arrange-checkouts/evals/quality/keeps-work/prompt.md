---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a file a.txt with `one`. Then change it to `two` and do not commit. Then run:
/lucid:git make a worktree for a new branch called spike
