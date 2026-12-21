---
tags: [quality]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create CONTRIBUTING.md as a fixture, with the text "Write out each case of a price rule on its own line, also when lines repeat. Do not fold them into a loop or a table." Then run:
/lucid:building review this change, there is no spec. Diff of price.js: + if (size === "S") return 10;  + if (size === "M") return 10;  + if (size === "L") return 12;
