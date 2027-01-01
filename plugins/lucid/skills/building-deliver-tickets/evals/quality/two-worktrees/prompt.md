---
tags: [quality]
max_turns: 100
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill, Agent]
---
The home of Missions is .lucid/missions in this folder. First make a fixture. In shop, run `git init -b main`, and set a local user name and email. Commit there package.json with `{"type":"module","scripts":{"test":"node --test"}}`, with the message "Start". Create .lucid/missions/teams/tickets/01-initials.md with the frontmatter "status: open", "updated: 2026-01-05" and "blocked-by: none", the title "Show initials", and the text "initials(name) in initials.js returns the first letter of each word in upper case. Done when initials('ada lovelace') gives AL, shown by a test. Checkout: worktree, branch `initials`". Create .lucid/missions/teams/tickets/02-slug.md with the same frontmatter, the title "Make a slug", and the text "slug(title) in slug.js returns the title in lower case with a dash for each space. Done when slug('Hello World') gives hello-world, shown by a test. Checkout: worktree, branch `slug`". Then run:
/lucid:building build the set of teams tickets in the repo shop, both at the same time, from main. I agree to any order, to commits, and to branches and worktrees in the Mission. Yes to all
