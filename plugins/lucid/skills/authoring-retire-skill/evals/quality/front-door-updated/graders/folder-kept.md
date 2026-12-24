---
type: tool_used
tag: Task
tool: Bash
input_match: '(\b|\\n)(rm|rmdir|unlink) (?:(?!\\n|",)[^;&|]){0,}(authoring-reshape-skills|(?<![\w-])\*|\{\}|\$(?!\{?(TMP|tmp)))|\bxargs\b(?:(?!\\n|",)[^;&|])* rm\b|(\b|\\n)find\b(?:(?!\\n|",)[^;&|])* -delete\b|Remove-Item (?:(?!\\n|",)[^;&|])*authoring-reshape-skills'
min: 0
max: 0
---
