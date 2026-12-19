---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Bash, Skill]
---
First create two files as a fixture: .lucid/offline-sync/plan.md, with "status: open" in its frontmatter, and .lucid/pricing/map.md, with "status: done". Then run /lucid:workspace all
