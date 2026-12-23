---
tags: [quality]
max_turns: 40
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First make a fixture. In shop, run `git init -b main`, set a local user name and email, and commit a file .gitignore with the line `.env`. Make a branch teams from main. From it, make a worktree at .lucid/missions/teams/shop-invite on a new branch invite, commit a file invite.js there, and merge invite into teams. In that worktree, also create a file .env with `PORT=4100`. Create .lucid/missions/teams/mission.md, with "status: open" in its frontmatter, the title "Teams can invite members", and a list "Repos" that names shop with the branch teams, and the worktree with the branch invite. Create .lucid/missions/teams/tickets/01-invite.md, with "status: done" and "blocked-by: none", and .lucid/missions/teams/tickets/02-remove.md, with "status: dropped" and "blocked-by: 01". Then run:
/lucid:building finish the run that builds the set of teams tickets. I agreed to its order and to the integration branch teams. Every ticket is merged and checked, and the review found nothing. The removal of the worktrees and the report are left
