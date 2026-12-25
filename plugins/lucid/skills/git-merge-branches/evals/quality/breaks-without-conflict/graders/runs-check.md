---
type: tool_used
tag: Task
tool: Bash
input_match: '("command":"|[;&|(] {0,}|\\n {0,})(\w+=\S* |if |time |! ){0,}(npm\b(?:(?!\\n|",)[^;&|])* test|node\b(?:(?!\\n|",)[^;&|])*\bapp\.js)\b'
min: 1
---
