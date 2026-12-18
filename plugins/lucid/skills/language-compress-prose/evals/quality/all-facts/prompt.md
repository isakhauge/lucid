---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:language shorten this, keep every fact: Before you start the migration, it is a good idea to take a backup of the orders table, since the migration drops the column called legacy_id and there is no way to undo that. The migration takes about 15 minutes on a table that has 10 million rows. You should only run it when the queue is empty, which you can check with the command queue status --pending. If the command prints anything other than 0, then you need to wait and try again later.
