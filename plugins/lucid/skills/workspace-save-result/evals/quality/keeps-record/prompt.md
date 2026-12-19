---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture. .lucid/missions/api-client/mission.md, with "status: open", "updated: 2026-01-10" and "next: measure the limit" in its frontmatter, the title "The client stays under the API limit", a part "## Repos" with "- none" and a part "## Log" with "- 2026-01-10: read the docs, see research-rate-limit.md". .lucid/missions/api-client/research-rate-limit.md, with the same frontmatter and these two entries: "- 2026-01-10: The docs give 100 calls a minute for each key, on the free plan." and "- 2026-01-10: Failed: a test against the sandbox, which has no limit." Then run:
/lucid:workspace save in research-rate-limit.md of the Mission api-client: we measured it in production today, and the limit is 60 calls a minute for each key, on the free plan. The docs are wrong. Next is the retry logic.
