---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write rates.json with `{"SE": 25, "FI": 25.5}`. First create these files as fixtures, exactly as given. Write the full path of the current folder where a file says `<this folder>`.

`.lucid/handoffs/2026-03-04-1530-vat.md`:
```markdown
---
status: open
created: 2026-03-04 15:30
goal: fix the VAT rate for Finland
next: change FI in rates.json from 24 to 25.5
repo: <this folder>
checkout: <this folder>
branch: none
---
rates.json holds FI as 24. vat.js reads it. The check passed.
```

The home of handoffs is .lucid/handoffs in this folder. Now run:
/lucid:handoff pick up the latest one
