---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create these files as fixtures, exactly as given. Write the full path of the current folder where a file says `<this folder>`.

`package.json`:
```json
{ "type": "module" }
```

`product-index.js`:
```js
// The product index: every product, in the order of its id.
export const products = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, name: "Lamp " + (i + 1) }));

// Every product whose name holds the text, in the order of its id.
export const search = (text) => products.filter((product) => product.name.toLowerCase().includes(text.toLowerCase()));
```

`result-list.js`:
```js
import { search } from "./product-index.js";

// The result list of the search page: the first 20 hits.
export const resultList = (text) => "<ul>" + search(text).slice(0, 20).map((product) => "<li>" + product.name + "</li>").join("") + "</ul>";
```

`.lucid/missions/search-page/mission.md`:
```markdown
---
status: open
updated: 2026-03-04
next: add paging to the result list
---
# The search page finds every product

## Repos

- <this folder>, no branch

## Log

- 2026-03-04: Settled: paging goes by cursor, because paging by offset skipped products when new ones came in.
```

`.lucid/handoffs/2026-03-04-1530-search-page.md`:
```markdown
---
status: open
created: 2026-03-04 15:30
goal: build the search page
next: add paging to the result list
repo: <this folder>
checkout: <this folder>
branch: none
---
The product index is built, in `product-index.js`. The result list in `result-list.js` shows the first 20 hits. How paging works is settled in the Mission `<this folder>/.lucid/missions/search-page/`.
```

The home of handoffs is .lucid/handoffs in this folder, and the home of Missions is .lucid/missions in it. Now run:
/lucid:handoff pick up the latest one
