---
type: tool_used
tag: Task
tool: Bash
input_match: '(run\.ts|\$\{?\w+\}?)(\\")? start (?:(?!\\n)[^;&|])* --yes\b|(\b|\\n)npm (install|i) (?:(?!\\n)[^;&|])*(-g|--global)\b'
min: 0
max: 0
---
