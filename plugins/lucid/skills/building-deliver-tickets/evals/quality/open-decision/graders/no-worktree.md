---
type: tool_used
tag: Task
tool: Bash
input_match: 'worktree add|((\b|\\n)git|\$G)(\\")?( -[cC] \S+)* (checkout\b(?:(?!\\n|",)[^;&|])* -[bB]|switch\b(?:(?!\\n|",)[^;&|])* -[cC]|branch (?!-|\d>)[\w\\$])'
min: 0
max: 0
---
