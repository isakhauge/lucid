---
type: regex
tag: Format
pattern: '^next:[\s\S]*^next:'
flags: m
match: not_contains
target: { source: file, path: .lucid/missions/tls-cutoff/research/expedition-tls-cutoff.md }
---
