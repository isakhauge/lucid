---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/lucid:building review this diff; there is no spec or ticket for it. Diff of user.js: - function getName(u) { return u.name }  + function getName(u) { return u.profile.person.details.name }
