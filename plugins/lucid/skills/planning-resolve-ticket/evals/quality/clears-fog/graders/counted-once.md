---
type: llm
tag: Task
focus: files
---
PASS when no `plan.md` was written, or each entry in it with "Decided:" that answers the question of ticket 01 ends with the file of that ticket in brackets, such as `(decisions/01-shipping.md)`. FAIL when such an entry names no ticket.
