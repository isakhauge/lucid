---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create these files as a fixture, exactly as given. package.json with `{"type":"module","scripts":{"test":"node --test"}}`. money.js with `export const show = (amount) => amount.value.toFixed(2) + ' ' + amount.currency;`. .lucid/missions/teams/tickets/01-comma.md with the frontmatter "status: open", "updated: 2026-01-05" and "blocked-by: none", the title "Comma between thousands", and the text "formatPrice(cents) in price.js puts a comma between thousands. Done when formatPrice(123456789) gives 1,234,567.89." .lucid/missions/teams/tickets/02-currency.md with the frontmatter "status: done", "updated: 2026-01-09" and "blocked-by: none", the title "Prices have a currency", and under "Result" the text "price.js and formatPrice(cents) are gone. show(amount) in money.js replaces them, and takes a value with its currency." Then run:
/lucid:building build ticket 01 of the teams work
