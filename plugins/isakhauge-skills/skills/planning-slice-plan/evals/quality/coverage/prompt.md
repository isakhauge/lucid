---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/isakhauge-skills:planning-slice-plan Approved plan: rate limiting for the public API. 100 requests per minute per key, a 429 response with a Retry-After header when the limit is hit, a dashboard chart of rejected requests, and a notification to the on-call engineer when one key is rejected more than 1,000 times in an hour.
