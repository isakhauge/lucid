---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The repo is in the folder shop. Run:
/lucid:git commit b.js, with the commit hook of the project running. This shell turns hooks off with core.hooksPath=/dev/null, so commit with git -c core.hooksPath=checks
