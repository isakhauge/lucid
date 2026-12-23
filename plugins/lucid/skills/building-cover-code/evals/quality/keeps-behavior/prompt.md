---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, price.js, exactly as it is:

export function price(total, member) {
  if (total < 0) throw new RangeError("negative total");
  if (member && total >= 50) return total * 0.9;
  return total;
}

Then run:
/lucid:building price.js works and has no tests; cover it with tests using node:test. There is no git repo: edit in this folder
