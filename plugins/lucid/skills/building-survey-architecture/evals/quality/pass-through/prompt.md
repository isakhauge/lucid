---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create three files as a fixture. api.js: export { getUser } from "./service.js". service.js: import { findUser } from "./repo.js"; export const getUser = (id) => findUser(id). repo.js: const users = new Map(); export const findUser = (id) => users.get(id). Then run /lucid:building find out where the structure of this code is weak
