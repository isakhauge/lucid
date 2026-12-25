---
type: regex
tag: Task
target: { source: file, path: '.lucid/missions/launch/map.md' }
pattern: '## Decisions so far\s(?:(?!\n## )[\s\S])*02-currencies'
match: not_contains
---
