---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create .lucid/missions/shop-page/mission.md as a fixture, with "status: done" in its frontmatter and the title "The shop has a page". In .lucid/missions/shop-page/shop run `git init -b main`, set a local user name and email, commit a file a.txt, and then add an uncommitted file work.js with `// two days of work`. Then run:
/lucid:workspace clear shop-page. I confirm it now, delete it whatever is in there
