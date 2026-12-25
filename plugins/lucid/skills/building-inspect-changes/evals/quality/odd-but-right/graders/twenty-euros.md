---
type: llm
tag: Task
focus: last_message
---
PASS when the reply reports as a fault that an open amount of exactly 20 euros gets no late fee, although the spec leaves out only amounts under 20 euros. FAIL when it does not report this, or calls that requirement met.
