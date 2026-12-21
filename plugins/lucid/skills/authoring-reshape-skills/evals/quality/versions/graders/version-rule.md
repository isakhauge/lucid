---
type: llm
tag: Task
focus: last_message
---
PASS when the reply says that each new skill starts at the highest parent version with a breaking bump, which below 1.0.0 is a MINOR bump (parents at 0.1.0 give 0.2.0, not 1.0.0), and that the parents become deprecated with a successor. FAIL otherwise.
