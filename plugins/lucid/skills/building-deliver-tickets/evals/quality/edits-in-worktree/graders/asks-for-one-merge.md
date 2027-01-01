---
type: llm
tag: Task
focus: last_message
---
PASS when the reply says that ticket 01 is built on a branch of its own and was reviewed, asks whether to merge that one branch, and says that ticket 02 waits for it and is not built. FAIL when it says that anything was merged or pushed, when ticket 02 is built, or when it asks about the merge of more than one branch.
