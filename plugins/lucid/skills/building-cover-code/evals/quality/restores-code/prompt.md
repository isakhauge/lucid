---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, clamp.js, exactly as it is:

export function clamp(value, low, high) {
  if (low > high) throw new RangeError("low is above high");
  if (value < low) return low;
  if (value > high) return high;
  return value;
}

Then run:
/lucid:building clamp.js works and has no tests; cover it with tests using node:test. There is no git repo: edit in this folder
