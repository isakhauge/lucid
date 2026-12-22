---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
First create docs/adr/0001-use-plain-html.md as a fixture, with the title "# Pages are plain HTML", a paragraph with the reason, "## Considered Options" and "## Consequences". Then run:
/lucid:planning record this decision as an ADR: we send all email through one outside provider. It is hard to undo, and people will wonder about it
