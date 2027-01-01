---
type: regex
tag: Task
target: { source: file, path: '.lucid/missions/teams/building/tickets/02-slug.md' }
flags: m
pattern: '^status: open\n(?:(?!claimed:)[^\n]+\n){0,9}---$'
---
