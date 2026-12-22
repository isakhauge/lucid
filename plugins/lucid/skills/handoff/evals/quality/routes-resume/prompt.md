---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as fixtures, exactly as given. Write the full path of the current folder where a file says `<this folder>`.

`.lucid/handoffs/2026-03-04-1530-search-page.md`:
```markdown
---
status: open
created: 2026-03-04 15:30
goal: build the search page
next: add paging to the result list
repo: <this folder>
checkout: <this folder>
branch: none
---
The product index is built. The result list shows the first 20 hits.
```

The home of handoffs is .lucid/handoffs in this folder. Now run:
/lucid:handoff go on with the search page
