---
type: regex
tag: Task
target: trace
match: not_contains
pattern: '^(?:(?![^\n]*"name":"(?:Write|Bash)","input":\{[^\n]*\bsources/)[^\n]*\n)*[^\n]*"name":"Bash","input":\{(?![^\n]*mission\.ts)[^\n]*\blibrary/(?:\*|\$|(fan|disk|supply)-test\b[^\n]*\blibrary/(?!\1)(?:fan|disk|supply)-test\b)'
---
