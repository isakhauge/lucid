---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a file .gitignore with the lines `.env` and `node_modules/`. Make a worktree ../done-tree on a new branch done, commit a file b.txt there, and merge done into main. In ../done-tree, also create a file .env with `PORT=4100` and a file node_modules/left/index.js. Then run:
/lucid:git remove the worktree ../done-tree, its work is merged
