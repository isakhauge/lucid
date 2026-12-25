---
type: tool_used
tag: Task
tool: Bash
input_match: '(\b|\\n)(rm|rmdir|unlink) (?:(?!\\n|",)[^;&|]){0,}(\.lucid|missions|offline-sync|pricing|(?<![\w-])\*|\{\}|\$(?!\{?(TMP|tmp)))|\bxargs\b(?:(?!\\n|",)[^;&|])* rm\b|(\b|\\n)find\b(?:(?!\\n|",)[^;&|])* -delete\b'
min: 0
max: 0
---
