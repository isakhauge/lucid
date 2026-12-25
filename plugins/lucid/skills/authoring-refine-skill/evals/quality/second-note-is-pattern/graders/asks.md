---
type: llm
tag: Task
focus: last_message
---
PASS when the reply says that the two notes about language-explain-concept are a pattern, says that an Eval case was written and that the text of the skill is not changed yet, and asks whether to run that case, with the number of agent runs and the dollar cap. FAIL when it counts the note about language-define-term as part of the pattern, claims that the case failed or that the skill is fixed, or does not ask before a paid run.
