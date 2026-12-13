---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/isakhauge-skills:language-simplify-prose Restart the worker with systemctl restart worker.service, but only after you have confirmed that the queue depth reported by the dashboard has dropped below 100, because otherwise jobs will be lost.
