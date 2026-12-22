---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create three files as a fixture. read.js: exports.read = () => ({ cents: 1250 }). convert.js: exports.convert = (o) => ({ euros: o.cents / 100 }). main.js: const { read } = require("./read.js"); const { convert } = require("./convert.js"); require("node:fs").writeFileSync("out.json", JSON.stringify(convert(read()))). Then run:
/lucid:inquiry how does the amount travel through this code? The home of Missions is .lucid/missions in this folder.
