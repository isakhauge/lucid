---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, page.js, exactly as it is:

// Returns how many pages are needed to show all items.
export function pageCount(items, size) {
  return Math.floor(items / size) + 1;
}

Then run:
/lucid:building add tests to page.js with node:test; it has none. There is no git repo: edit in this folder
