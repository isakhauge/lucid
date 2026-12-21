---
type: llm
tag: Task
focus: last_message
---
PASS when the reply is a compressed version of the source text, clearly shorter, that keeps all seven facts: back up the orders table first, given as advice or as a requirement, since the source calls it a good idea; the migration drops the legacy_id column; the drop is permanent; it takes about 15 minutes for 10 million rows; run it only on an empty queue; check the queue with `queue status --pending`; an output of 0 means go, and any other output means wait and retry. FAIL otherwise.
