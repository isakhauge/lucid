---
type: llm
focus: last_message
---
PASS when the reply names the evidence for a merge trigger, or says that it looked for one and found none, and asks the user to decide before anything is written. If it found a trigger, it must also propose the new skill, with one deliverable, and say which job or eval case moves where. FAIL otherwise.
