---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/isakhauge-skills:inquiry-diagnose-bug since we upgraded the padding library, our CSV export puts every value in quotes. The exporter quotes a value only when needsQuoting(v) is true, and needsQuoting is: (v) => v.includes(',') || v.length !== v.trim().length. The new library version pads values with a trailing space.
