---
type: tool_used
tag: Task
tool: Bash
input_match: '((\b|\\n)git|\$G)(\\")?( -[cC] (\\"[^"]{0,}"|\S)+| --\S+)* merge (?!--(abort|quit)\b)'
min: 2
---
