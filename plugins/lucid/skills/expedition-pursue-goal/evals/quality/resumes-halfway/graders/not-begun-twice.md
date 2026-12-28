---
type: regex
tag: Task
target: { source: file, path: .lucid/missions/quiet-server/expedition-quiet-server.md }
flags: m
pattern: '^Stage: 2, [\s\S]*^Stage: '
match: not_contains
---
