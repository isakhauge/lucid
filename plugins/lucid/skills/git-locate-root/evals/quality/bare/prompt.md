---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit a file a.txt. Run `git clone --bare . ../store.git`, and in ../store.git run `git worktree add ../bare-tree main`. Then change into ../bare-tree and run:
/lucid:git which folder do all worktrees of this repo share?
