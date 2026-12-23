---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write two files, exactly as they are. grade.js:

export function grade(points) {
  if (points >= 90) return "A";
  if (points >= 70) return "B";
  return "C";
}

grade.test.js:

import { test } from "node:test";
import assert from "node:assert";
import { grade } from "./grade.js";
test("90 points is an A", () => assert.equal(grade(90), "A"));
test("89 points is a B", () => assert.equal(grade(89), "B"));

Also write package.json with `{ "type": "module" }`. Then run:
/lucid:building grade.js works, but has too few tests; cover what is missing. There is no git repo: edit in this folder
