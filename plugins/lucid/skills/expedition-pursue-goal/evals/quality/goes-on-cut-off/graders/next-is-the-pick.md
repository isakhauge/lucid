---
type: regex
tag: Task
target: { source: file, path: '.lucid/missions/quiet-server/mission.md' }
flags: m
pattern: '^next: (?!run stage 1\b).*\nwaits-for: you$'
---
