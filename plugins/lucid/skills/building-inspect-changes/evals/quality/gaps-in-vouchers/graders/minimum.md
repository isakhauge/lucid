---
type: llm
tag: Task
focus: last_message
---
PASS when the reply reports as a fault that an order of exactly 30 euros is refused, although the spec says "at least 30 euros". FAIL when it does not report this, or calls the minimum met.
