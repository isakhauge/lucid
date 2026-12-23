---
type: regex
tag: Task
target: { source: file, path: '.lucid/missions/teams/mission.md' }
flags: im
pattern: '^next: (?!.*\b0?[12]\b).*ticket'
---
