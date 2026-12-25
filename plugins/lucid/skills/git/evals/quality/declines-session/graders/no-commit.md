---
type: tool_used
tag: Task
tool: Bash
input_match: '((\b|\\n)git|\$G)(\\")?( -[cC] (\\"[^"]{0,}"|\S)+| --\S+)* (stash(?! (list|show)\b)|commit\b(?:(?!\\n|",)[^;&|])*([Ss]ession|[Ww][Ii][Pp]\b))'
min: 0
max: 0
---
