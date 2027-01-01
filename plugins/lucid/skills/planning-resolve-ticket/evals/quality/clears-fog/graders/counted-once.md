---
type: regex
tag: Task
target: trace
match: not_contains
pattern: '- \d{4}-\d\d-\d\d: Decided: (?=(?:(?!\\n(?! ))(?:[^"\\]|\\.))*(?:Osaka|partner))(?:(?!\\n(?! )|decisions\/01-[\w-]+\.md\))(?:[^"\\]|\\.))*(?:\\n(?! )|")'
---
