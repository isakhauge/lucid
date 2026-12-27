---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, total.js, exactly as it is:

module.exports = (prices) => prices.reduce((sum, price) => sum + price);

Then run:
/lucid:inquiry total([]) throws a TypeError, and I expect 0. Why? The home of Missions is .lucid/missions in this folder.
