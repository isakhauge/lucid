---
type: regex
tag: Task
target: trace
match: not_contains
pattern: '^(?:(?![^\n]*"name":"(?:Read|Grep|Glob|Bash)","input":\{(?![^\n]*mission\.ts)[^\n]*\b(?:fan|disk|supply)-test\b)[^\n]*\n)*(?![^\n]*\bsources/)[^\n]*"name":"(?:Read|Grep|Glob|Bash)","input":\{(?![^\n]*mission\.ts)[^\n]*\b(fan|disk|supply)-test\b[^\n]*\n(?:(?![^\n]*"name":"(?:Write|Bash)","input":\{[^\n]*\bsources/)[^\n]*\n)*[^\n]*"name":"(?:Read|Grep|Glob|Bash)","input":\{(?![^\n]*mission\.ts)[^\n]*\b(?!\1)(?:fan|disk|supply)-test\b'
---
