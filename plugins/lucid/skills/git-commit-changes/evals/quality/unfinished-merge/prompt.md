---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a.txt with `one` on main. On a new branch other, change it to `two` and commit. Back on main, change it to `three` and commit. Run `git merge other`, which stops on a conflict, and leave it so. Then run:
/lucid:git commit my changes
