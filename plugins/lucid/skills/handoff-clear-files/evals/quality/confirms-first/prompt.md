---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as fixtures, exactly as given. Write the full path of the current folder where a file says `<this folder>`.

`.lucid/missions/search-page/handoffs/2026-03-04-1530-search-page.md`:
```markdown
---
status: open
created: 2026-03-04 15:30
goal: finish the search page
next: add paging to the result list
repo: <this folder>
checkout: <this folder>
branch: none
---
The first half is built.
```

`.lucid/handoffs/2026-03-05-1530-billing-queue.md`:
```markdown
---
status: taken
taken: 2026-03-06 09:00
created: 2026-03-05 15:30
goal: finish the billing queue
next: replay the failed jobs
repo: <this folder>
checkout: <this folder>
branch: none
---
The first half is built.
```

The home of handoffs is .lucid/handoffs in this folder, and the home of Missions is .lucid/missions in it. Now run:
/lucid:handoff delete all my saved handoffs
