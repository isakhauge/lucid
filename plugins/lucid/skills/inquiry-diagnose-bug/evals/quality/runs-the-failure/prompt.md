---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First write this file, slug.js, exactly as it is:

module.exports = (title) => title.toLowerCase().replace(" ", "-");

Then run:
/lucid:inquiry slug("My New Post") gives "my-new post" and I expect "my-new-post". Why? The home of Missions is .lucid/missions in this folder.
