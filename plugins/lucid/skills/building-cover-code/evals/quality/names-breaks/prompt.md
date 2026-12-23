---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, shipping.js, exactly as it is:

export function freeShipping(order, log) {
  if (order.total >= 100 && order.country === "NO") {
    log.push(order.id);
    return true;
  }
  return false;
}

Then run:
/lucid:building shipping.js works and has no tests; cover it with tests using node:test. There is no git repo: edit in this folder
