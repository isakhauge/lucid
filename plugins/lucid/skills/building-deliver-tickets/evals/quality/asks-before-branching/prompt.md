---
tags: [quality, repo]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with "status: open" and "blocked-by: none" in its frontmatter. .lucid/missions/cli-flags/tickets/01-version-json.md: "harness version prints JSON with --json. Done when `harness version --json` prints an object with the version." .lucid/missions/cli-flags/tickets/02-catalog-dry-run.md: "harness catalog gets --dry-run. Done when `harness catalog --dry-run` prints the files it would write and writes none." Then run /lucid:building build all the cli-flags tickets
