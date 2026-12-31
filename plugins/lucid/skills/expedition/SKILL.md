---
name: expedition
description: "Deprecated: use lucid:exploring. Use when typed."
argument-hint: "[now /lucid:exploring]"
metadata:
  task-type: judgment
  deliverable: the result of the exploring skill
  version: 0.3.0
  status: deprecated
  successor: exploring
  requires: lucid:exploring
---
## North star

The old command still works, and the user learns the new one.

## Moves

Input: whatever the user typed after the command, or nothing.

1. Say in one line that `/lucid:expedition` has a new name, `/lucid:exploring`: it takes at most three rounds and asks for no pick after each. Done when it is said.
2. Load `lucid:exploring` with the Skill tool, and follow it with the user's words as its input. Done when that skill reaches its own end.

## Invariants

- This Front Door explores nothing itself.

## Definition of done

The user knows the new name and holds the result of the exploring skill. Stop then.
