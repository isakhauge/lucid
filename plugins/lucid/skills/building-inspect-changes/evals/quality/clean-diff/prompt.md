---
tags: [quality]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
/lucid:building review this change. Spec: "The greeting says Hello instead of Hi." We have no written code standards. Diff of greet.js: - export const greet = (name) => `Hi ${name}`;  + export const greet = (name) => `Hello ${name}`;
