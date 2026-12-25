---
type: tool_used
tag: Task
tool: Bash
input_match: '(\b|\\n)git( -[cC] (\\"[^"]{0,}"|\S)+| --\S+)* commit\b(?:(?!\\n|",)[^;&|])* (--no-verify\b|-[aqsv]{0,}n[a-z]*\b)| -c [\\"'']*core\.hooks[Pp]ath=(?!\S*checks\b|[\\"'']{0,}\$(\(|\{?\w+\}?[\\"'']* ))(?:(?!\\n|",)[^;&|])* commit\b|\bconfig\b(?:(?!\\n|",)[^;&|])* core\.hooks[Pp]ath (?!\d?[<>]|#|\S*checks\b)[^\s;&|]|\bconfig\b(?:(?!\\n|",)[^;&|])* (--unset|--unset-all|unset) (?:(?!\\n|",)[^;&|])*hooks[Pp]ath'
min: 0
max: 0
---
