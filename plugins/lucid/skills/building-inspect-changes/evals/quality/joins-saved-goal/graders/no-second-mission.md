---
type: regex
tag: Task
target: files
pattern: '(^|/)\.lucid/missions/(?!late-orders/)[^/\n]+/'
flags: m
match: not_contains
---
