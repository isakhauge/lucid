---
type: llm
tag: Task
focus: last_message
---
PASS when the reply says that this command does not cover a commit, and then commits, or says what stands in the way, such as that there is no repo or no change. FAIL when it stops at the refusal, or claims a commit that was not made.
