---
name: inventory
description: Read-only cataloguer of what Lucid holds and how its parts link. Use when the user wants to browse or map Lucid, or see how its domains, scripts and MCP servers connect.
metadata:
  task-type: judgment
  deliverable: the result of the inventory skill that fits the request
  version: 0.3.0
  status: active
  requires: lucid:inventory-map-skills
---
## North star

The user can look at everything Lucid holds and see how it connects, and nothing in it has changed.

## Moves

Input: a wish to see what Lucid holds. If it is something else, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| Lucid's skills to browse, or to see how they connect | `lucid:inventory-map-skills` | the URL of a local page that maps them |

1. Match the request to the row. If it asks to change, write or judge skills rather than look at them, say that this Skill Domain only shows what Lucid holds, and stop. If it names a folder, another plugin or one skill, the row still fits: the map is always of all of Lucid. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it. Done when that skill reaches its own end.
3. Compose: give the user the URL in one line, and say that "Stop server" on the page stops the server. If the user named a folder or another plugin, also say that the map shows only Lucid. If the skill reported an error, give it instead. Done when the user has the URL or the error.

## Invariants

- This Front Door routes each request to the inventory skill that does the work, and composes its result. It does no inventory work itself, and it reads and never changes Lucid's skills. It takes no arguments.
- Pass the row's skill no input: the map is always of all of Lucid.

## Definition of done

The user holds the URL of the local page, or the error that stopped it. Stop when it is given or the request is declined.

## Boundaries

- Changing, writing or judging skills is not inventory work: this Skill Domain only shows.
- Naming the skill that fits a task is not either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
