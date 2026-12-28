---
type: regex
tag: Task
pattern: '^Stage: 1, [\s\S]*^New finding: (?:yes|no)[\s\S]*^Recommended: \S'
flags: m
target: { source: file, path: .lucid/missions/tls-cutoff/research/expedition-tls-cutoff.md }
---
