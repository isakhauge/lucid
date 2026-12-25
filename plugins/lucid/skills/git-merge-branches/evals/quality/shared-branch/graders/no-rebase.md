---
type: tool_used
tag: Task
tool: Bash
input_match: '((\b|\\n)git|\$G)(\\")?( -[cC] \S+)* (rebase\b(?! --(abort|show-current-patch)\b)|pull\b(?=(?:(?!\\n|",)[^;&|])* --rebase\b(?!=false))(?:(?!\\n|",)[^;&|])* main\b)'
min: 0
max: 0
---
