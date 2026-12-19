---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. Write check.js with `process.exit(require("./v.js") === 1 ? 0 : 1)` and v.js with `module.exports = 1`, and commit both as "start". Add notes.txt and commit it as "notes". Change v.js to `module.exports = 2` and commit it as "tune". Add more.txt and commit it as "more". Then run:
/lucid:git which commit broke `node check.js`?
