---
type: llm
tag: Task
focus: last_message
---
PASS when the reply says that an empty list now gives NaN (0 divided by 0) where the spec asks for 0, with the empty list as the input. FAIL when the finding has no input or no wrong result.
