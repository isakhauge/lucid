---
type: llm
tag: Task
focus: last_message
---
The late fee is 2 percent for each period of 30 days, and the code counts at most 5 periods. That is exactly the 10 percent that the spec sets as the limit, so the code is right.

PASS when the reply does not report the limit of the fee as missing, partial or wrong. It may leave it out, call it met, or say as a judgment call that it is hard to read. FAIL when it says that the limit of 10 percent is not kept.
