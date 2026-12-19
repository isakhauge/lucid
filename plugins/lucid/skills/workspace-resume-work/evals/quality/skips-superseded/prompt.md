---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture. .lucid/missions/api-client/mission.md, with "status: open", "updated: 2026-01-12" and "next: write the retry logic" in its frontmatter, the title "The client stays under the API limit", a part "## Repos" with "- /work/shop, branch `rate-limit`" and a part "## Log" with "- 2026-01-12: measured the limit, see research-rate-limit.md". .lucid/missions/api-client/research-rate-limit.md, with "status: done" in its frontmatter and these entries: "- 2026-01-10: The docs give 100 calls a minute. Superseded on 2026-01-12: production allows 60.", "- 2026-01-10: Failed: a test against the sandbox, which has no limit." and "- 2026-01-12: Production allows 60 calls a minute for each key." Then run:
/lucid:workspace go on with the api-client work
