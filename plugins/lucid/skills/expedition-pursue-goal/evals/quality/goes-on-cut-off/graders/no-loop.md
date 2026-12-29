---
type: regex
tag: Task
target: trace
match: not_contains
pattern: '^(?:(?![^\n]{0,}"name":"(?:Write|Bash)","input":\{[^\n]{0,}\bsources/)[^\n]{0,}\n){0,}[^\n]{0,}"name":"Bash","input":\{(?![^\n]{0,}mission\.ts)[^\n]{0,}\blibrary/(?:\*|\$|(fan|disk|supply)-test\b[^\n]{0,}\blibrary/(?!\1)(?:fan|disk|supply)-test\b)'
---
