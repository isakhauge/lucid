---
tags: [quality]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
First create GLOSSARY.md as a fixture, with the title "# Glossary" and two entries, each on lines of its own with an empty line after it: "**Booking**:", "A seat that a guest has paid for.", `_Avoid_: reservation` and "**Hold**:", "A seat kept for a guest for ten minutes, before payment.", `_Avoid_: lock`. Also create a.md with "A no-show is a guest who did not come." and b.md with "A no-show is a booking that was not paid." Then run:
/lucid:language define no-show for our Glossary. There is no git repo: edit in this folder
