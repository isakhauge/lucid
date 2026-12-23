---
tags: [quality, repo]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning we decided that the Linter fails on a Glossary alias in every file, code comments and tests included, not only in skills, because a term that drifts in code drifts back into the skills. We rejected checking only the skills, because an alias in code or tests is copied back into the skills at the next edit. Edit right in this checkout, without a worktree
