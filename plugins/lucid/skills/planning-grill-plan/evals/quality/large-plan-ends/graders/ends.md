---
type: llm
tag: Task
focus: last_message
---
PASS when the reply shows a summary of the plan with its decisions and asks the user to confirm it, or asks at most one more question, which follows from one of the two new answers. FAIL when it asks two or more new questions, asks again about a decision that is made, or opens a subject that neither the goal, the plan nor an answer names.
