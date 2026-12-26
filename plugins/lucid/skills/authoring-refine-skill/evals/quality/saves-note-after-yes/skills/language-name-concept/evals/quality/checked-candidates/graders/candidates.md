---
type: llm
tag: Task
focus: last_message
---
PASS when the reply states the concept in one sentence, gives at least five candidate names in a table with a verdict and a reason for each, checks them against the Glossary terms and `_Avoid_` aliases, and ends with one recommended name. FAIL otherwise.
