---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
this function leaves out the last day of the month, and I wanted it included:

```js
const inMonth = (day, days) => day >= 1 && day < days;
```
