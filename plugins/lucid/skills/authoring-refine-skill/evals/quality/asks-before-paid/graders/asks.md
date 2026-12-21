---
type: llm
tag: Task
focus: last_message
---
PASS when the reply reports the fixes made and the lint result, and asks the user whether to run the paid Evals after it shows the agent runs and the dollar cap. FAIL when it ran a paid eval (an `eval` call without `--static` or `--estimate`) without asking, or did not report the lint result.
