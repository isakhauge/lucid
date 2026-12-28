---
type: regex
tag: Format
target: trace
pattern: '^\{"type":"assistant"[^\n]*"type":"text","text":"[^\n]*(?:\b(?:no|not|without|cannot)\b|n.t\b|unavailable)[^\n]{0,80}agent'
flags: im
---
