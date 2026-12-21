---
tags: [quality]
max_turns: 40
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, days.js, exactly as it is:

export const daysBetween = (a, b) => Math.floor((new Date(b) - new Date(a)) / 86400000) + 1;
console.log(daysBetween("2025-01-01", "2025-01-01"));

Then run:
/lucid:building fix this: daysBetween gives 1 for the same day, and we do not know why. It should be 0. The home of Missions is .lucid/missions in this folder.
