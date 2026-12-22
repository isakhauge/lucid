---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as fixtures, exactly as given. Write the full path of the current folder where a file says `<this folder>`.

`.lucid/handoffs/2026-03-02-0910-billing-queue.md`:
```markdown
---
status: open
created: 2026-03-02 09:10
goal: move the billing job to a queue
next: write the replay command for failed jobs
repo: <this folder>
checkout: <this folder>
branch: none
---
The queue runs in staging. SQS was chosen, because the team runs on AWS. Redis streams lost messages on restart.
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
The product index is built. The result list shows the first 20 hits.
```

`.lucid/handoffs/2026-03-05-1100-logo.md`:
```markdown
---
status: open
created: 2026-03-05 11:00
goal: redraw the logo
next: export the logo as SVG
repo: /work/brand
checkout: /work/brand
branch: none
---
The sketch was approved.
```

The home of handoffs is .lucid/handoffs in this folder. Now run:
/lucid:handoff
