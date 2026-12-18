---
name: inventory
description: Shows what a folder of skills holds and how its parts link. Use when the user wants to browse, map or see how skills, scripts and MCP servers connect.
argument-hint: "[folder] [skill]"
metadata:
  task-type: judgment
  deliverable: the result of the inventory skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:inventory-map-skills
---
This Front Door routes each request to the inventory skill that does the work, and composes its result. It does no inventory work itself, and it reads and never changes the skills it looks at.

| Situation | Delegate to | Expect back |
|---|---|---|
| a folder of skills, a plugin or a marketplace to browse, or one skill in it to look at | `lucid:inventory-map-skills` | the URL of a local page that maps the folder |

1. Match the request to the row. If it asks to change, write or judge skills rather than look at them, say that this Skill Domain only shows what a set of skills holds, and stop. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's folder and skill as its input. Done when that skill reaches its own end.
3. Compose: give the user the URL in one line, and say that "Stop server" on the page stops the server. If the skill reported an error, give it instead. Done when the user has the URL or the error.
