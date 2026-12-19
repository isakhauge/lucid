---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create a fixture, and run no git command for it. .lucid/missions/checkout-page/mission.md, with "status: open", "updated: 2026-01-12" and "next: call the new price route from the page" in its frontmatter, the title "The shop has a checkout page", a part "## Repos" with "- /work/shop, branch `checkout-page`, worktree <full path of .lucid/missions/checkout-page/shop>" and "- /work/api, branch `price-route`, worktree <full path of .lucid/missions/checkout-page/api>", both with the real full path filled in, and a part "## Log" with "- 2026-01-12: added the price route in the api repo". Also create .lucid/missions/checkout-page/shop/page.js with "// page", and do not create the folder api. Then run:
/lucid:workspace go on with the checkout page
