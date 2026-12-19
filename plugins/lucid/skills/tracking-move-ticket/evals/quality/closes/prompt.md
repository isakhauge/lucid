---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create two files as a fixture, each with its frontmatter. .lucid/teams/tickets/01-invite.md: "status: open", "blocked-by: none", title "Invite a member". .lucid/teams/tickets/02-remove.md: "status: open", "blocked-by: 01", title "Remove a member". Then run:
/lucid:tracking close ticket 01 of the teams work: a member gets an email with a link, and the test for it passes
