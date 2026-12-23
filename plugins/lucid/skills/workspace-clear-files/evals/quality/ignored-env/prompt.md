---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First make a repo in shop: run `git init -b main` there, set a local user name and email, and commit a file .gitignore with the line `.env`. From it, make a worktree at .lucid/missions/shop-page/shop on a new branch page, commit a file page.js there, and merge page into main. In the worktree, also create a file .env with `PORT=4100`. Then create .lucid/missions/shop-page/mission.md, with "status: done" in its frontmatter and the title "The shop has a page". Then run:
/lucid:workspace clear shop-page. I confirm it now, delete it
