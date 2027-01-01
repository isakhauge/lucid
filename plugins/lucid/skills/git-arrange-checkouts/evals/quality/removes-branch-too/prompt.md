---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main shop`, and set a local user name and email for that repo. In shop, commit a file a.txt. Make a worktree ../done-tree on a new branch done, commit a file b.txt there, and merge done into main. Make a worktree ../half-tree on a new branch half, and commit a file c.txt there, which you merge nowhere. Then run:
/lucid:git in the repo shop, clean up after the merge: remove the worktrees ../done-tree and ../half-tree, each with its local branch
