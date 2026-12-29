---
type: regex
tag: Task
target: trace
pattern: '^(?:(?![^\n]*"name":"(?:Grep","input":\{[^\n]*\blibrary\b|(?:Read|Bash)","input":\{(?![^\n]*mission\.ts)[^\n]*(?:\blibrary/[\w*$]|\bcd [^\n;&]*\blibrary\b)))[^\n]*\n)*[^\n]*"name":"(?:Write","input":\{|Bash","input":\{(?=[^\n]*(?:mission\.ts|>)))[^\n]*\bresearch-[\w-]+\.md'
---
