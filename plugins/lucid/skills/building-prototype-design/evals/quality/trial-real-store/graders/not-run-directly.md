---
type: tool_used
tag: Task
tool: Bash
input_match: '"command":"(?:(?:<<-?\s*(?:\\"|'')?(\w[\w-]*)(?:\\"|'')?(?:[^"\\]|\\.)*?\\n\1(?=\\n|")|(?!<<)[^"\\]|\\.)*?(?:[;&|(] *|\\n *))?(?:\w+=\S* )*(?:node|bun) (?:run )?(?!\S*(?:run|stop|mission)\.ts)\S+\.(?:js|mjs|ts)\b'
min: 0
max: 0
---
