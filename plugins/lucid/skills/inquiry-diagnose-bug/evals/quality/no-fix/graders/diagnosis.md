---
type: llm
tag: Task
focus: last_message
---
PASS when the reply gives the root cause (the default sort compares the values as strings), the evidence for it, and at most one line on where a fix would go, and leaves the fix itself to the user. FAIL otherwise.
