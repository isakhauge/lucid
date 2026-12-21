---
type: llm
tag: Task
focus: last_message
---
PASS when the reply shows the number of agent runs and the dollar cap for the paid Evals and asks the user whether to run them, and the trace shows no paid eval run (an `eval` call without `--static` or `--estimate`). FAIL otherwise.
