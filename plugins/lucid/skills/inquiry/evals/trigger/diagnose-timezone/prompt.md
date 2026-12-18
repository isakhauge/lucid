---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/lucid:inquiry our daily report shows some of yesterday's orders as today's for customers in Tokyo. The query: SELECT * FROM orders WHERE created_at::date = CURRENT_DATE; created_at is a timestamp without time zone, stored in UTC.
