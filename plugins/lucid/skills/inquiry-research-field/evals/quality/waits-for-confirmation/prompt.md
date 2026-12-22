---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill, Agent, WebSearch, WebFetch]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture. .lucid/missions/old-tls/research-old-tls-map.md, with "status: done" in its frontmatter and a table with RFC 8996 (established), RFC 7568 (established) and RFC 8446 (established). .lucid/missions/old-tls/research-old-tls-picks.md, with "status: open" and "next: the user confirms the picks" in its frontmatter, a part "Gap analysis" with "RFC 8996, because it is the newest" and a part "Information foraging" with "RFC 7568, because it explains why SSL 3.0 fell". Then run:
/lucid:inquiry go on with the research of the field of old TLS versions
