---
type: regex
tag: Task
target: { source: file, path: '.lucid/missions/teams/building/tickets/02-badge.md' }
flags: m
pattern: '^status: open\n(?:[^\n]+\n){0,6}waits-for: you'
---
