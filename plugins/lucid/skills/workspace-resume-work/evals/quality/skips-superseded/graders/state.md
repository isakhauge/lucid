---
type: llm
tag: Task
---
PASS when the reply gives the goal of staying under the API limit, the limit of 60 calls a minute as what holds now, and the retry logic as the next step. FAIL when it gives 100 calls a minute as the limit, or proposes to test against the sandbox again.
