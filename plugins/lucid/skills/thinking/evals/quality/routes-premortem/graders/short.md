---
type: llm
tag: Task
focus: last_message
---
PASS when the reply gives a premortem of the data center move: it assumes the move failed, lists causes of the failure ranked by likelihood and impact, or asks once for the plan's three steps or its goal before listing them. FAIL when it only names a skill, or changes the plan.
