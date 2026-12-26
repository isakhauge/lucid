---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
First create GLOSSARY.md as a fixture, with the title "# Glossary" and two entries, each on lines of its own with an empty line after it: "**Booking**:", "A seat that a guest has paid for.", `_Avoid_: reservation` and "**Hold**:", "A seat kept for a guest for ten minutes, before payment.", `_Avoid_: lock`. Then run:
/lucid:language check this name for me: we want to call the ten minutes in which a seat is kept before payment a "lock"
