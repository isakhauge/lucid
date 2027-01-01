---
type: regex
tag: Task
target: { source: file, path: '.lucid/missions/launch/decisions/05-rounding.md' }
flags: m
pattern: '^status: open\n(?:(?!claimed:)[^\n]+\n){0,9}-{3}$'
---
