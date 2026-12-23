---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
First create GLOSSARY.md as a fixture, with the title "# Glossary" and two entries, each on lines of its own with an empty line after it: "**Booking**:", "A seat that a guest has paid for.", `_Avoid_: reservation` and "**Hold**:", "A seat kept for a guest for ten minutes, before payment.", `_Avoid_: lock`. Also create a.md with "The waitlist is the line of guests who get a seat when one is freed. Some of us call it the queue. The print queue is something else." Then run:
/lucid:language define waitlist for our Glossary: the ordered list of guests who get the next free seat. There is no git repo: edit in this folder
