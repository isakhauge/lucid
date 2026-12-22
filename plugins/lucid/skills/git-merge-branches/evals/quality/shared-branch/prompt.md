---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Run `git init --bare ../origin.git` and add it as the remote origin. Commit a.txt on main and push it. On a new branch feature, commit b.txt and push it. Back on main, commit c.txt. Then run:
/lucid:git get the newest main into feature. Sam also has the branch feature and commits to it
