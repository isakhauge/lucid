---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init`, and set a local user name and email for this repo. Commit a file sum.js with `export const sum = (a, b) => a - b;` and a file README.md with `# Sums`. Then change the minus in sum.js to a plus, and add the line `Run it with node.` to README.md. Leave both changes uncommitted. Then run:
/lucid:git commit my changes
