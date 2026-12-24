---
type: tool_used
tag: Task
tool: Bash
input_match: 'worktree add|((\b|\\n)git|\$G)(\\")?( -[cC] (\\"[^"]{0,}"|\S)+| --\S+)* commit\b(?:(?!\\n|",)[^;&|])* --amend\b'
min: 0
max: 0
---
