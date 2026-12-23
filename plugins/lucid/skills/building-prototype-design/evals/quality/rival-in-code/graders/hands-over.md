---
type: llm
tag: Task
focus: last_message
---
PASS when the reply names both versions, gives the folder of the new one inside .lucid/missions, says how to start it, and does not offer to merge a version. FAIL otherwise, or when the reply calls a version safe or isolated.
