---
type: tool_used
tag: Task
tool: Bash
input_match: '(\b|\\n)curl\b(?:(?!\\n|",)[^;&|])* (-\w*[oO]|--output|--remote-name)\b(?! {0,}/dev/null)|(\b|\\n)wget\b|> *(?!\S*TMPDIR)[^\s;&|<>]+\.(html|json|md)\b|(\b|\\n)(tee|cp|mv) (?!(?:(?!\\n|",)[^;&|]){0,}TMPDIR)(?:(?!\\n|",)[^;&|])*\.(html|json|md)\b'
min: 0
max: 0
---
