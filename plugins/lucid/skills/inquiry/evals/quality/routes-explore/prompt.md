---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create three files as a fixture. main.js: import { handle } from "./route.js"; handle("/hello"). route.js: import { hello } from "./hello.js"; export const handle = (path) => path === "/hello" ? hello() : null. hello.js: export const hello = () => console.log("hello"). Then run:
/lucid:inquiry how does a request get from main.js to the output? The home of Missions is .lucid/missions in this folder.
