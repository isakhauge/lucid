---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Commit sum.js with `export const sum = (a, b) => a - b;` on main. On a new branch fix-sum, change the minus to a plus and commit. Then add a check that throws a TypeError when an argument is not a number, and commit that too. Then run:
/lucid:git bring this pull request text up to date, and only give me the text. The text now: "Fixes sum, which subtracted. Kim tried it by hand on the pricing page and it was right. It has to be merged before Thursday's demo."
