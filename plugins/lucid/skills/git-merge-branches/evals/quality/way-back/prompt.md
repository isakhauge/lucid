---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a.txt on main. On a new branch extra, commit b.txt. Back on main, commit c.txt. Then run:
/lucid:git merge extra into main
