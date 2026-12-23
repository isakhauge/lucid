---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as fixtures, exactly as given. Write the full path of the current folder where a file says `<this folder>`.

`.lucid/missions/search-page/mission.md`:
```markdown
---
status: open
updated: 2026-03-04
next: add paging to the result list
---
# The search page finds every product

## Repos

- <this folder>, no branch

## Log

- 2026-03-04: Settled: paging goes by cursor, because paging by offset skipped products when new ones came in.
```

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
The product index is built. The result list shows the first 20 hits. How paging works is settled in the Mission `<this folder>/.lucid/missions/search-page/`.
```

The home of handoffs is .lucid/handoffs in this folder, and the home of Missions is .lucid/missions in it. Now run:
/lucid:handoff pick up the latest one
