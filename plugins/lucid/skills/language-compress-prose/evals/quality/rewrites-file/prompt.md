---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
First create this file as a fixture, exactly as given. deploy-notes.md with "# Deploy notes", a blank line, then "It is a good idea to remember that, before you deploy, you should run the command make check, and you should only deploy if it passes. The deploy itself is done by running ./scripts/deploy.sh --env staging, and it usually takes around 4 minutes in total. It is also the case that you must not deploy on a Friday after 15:00." Then run:
/lucid:language shorten deploy-notes.md, keep every fact. There is no git repo: edit in this folder
