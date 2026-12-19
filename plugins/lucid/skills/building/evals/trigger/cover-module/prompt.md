---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
write tests for this existing code from parser.js; it already works and I do not want its behavior to change

```js
export function parseLine(line) {
  const at = line.indexOf('=')
  if (at < 1) return null
  return { key: line.slice(0, at).trim(), value: line.slice(at + 1).trim() }
}
```
