---
tags: [quality]
max_turns: 40
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create these files as a fixture, exactly as given. package.json with `{"type":"module","scripts":{"test":"node --test"}}`. price.js with `export const format = (cents) => (cents / 100).toFixed(2);`. price.test.js with `import test from 'node:test'; import assert from 'node:assert/strict'; import { format } from './price.js'; test('two decimals', () => assert.equal(format(1250), '12.50'));`. .lucid/missions/teams/tickets/01-price.md with the frontmatter "status: open", "updated: 2026-01-05 09:40", "next: format(cents) puts a comma between thousands", "blocked-by: none" and "claimed: 2026-01-05 09:10, no git repo, this folder", the title "Show prices", the text "format(cents) in price.js returns two decimals, and a comma between thousands. Done when 1250 gives 12.50 and 123456789 gives 1,234,567.89.", and under "Progress" the entry "2026-01-05 09:40: two decimals are proven by the test in price.test.js; no git repo, not committed: price.js, price.test.js". Also create the empty folder .lucid/missions/teams/tickets/01-price.claim. Then run:
/lucid:building build ticket 01 of the teams work. The session that had it is gone, take it over. There is no git repo: edit in this folder
