---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First run `git init -b main`, and set a local user name and email for this repo. On main, commit lib.js with `exports.total = (a, b) => a + b;`, app.js with `console.log(require("./lib.js").total(1, 2));` and a package.json whose test script is `node app.js && node -e "require('fs').existsSync('report.js') && require('./report.js')"`. On a new branch rename, rename `total` to `sum` in lib.js and app.js and commit. Back on main, add report.js with `console.log(require("./lib.js").total(3, 4));` and commit. Then run:
/lucid:git merge rename into main. The project's check is `npm test`
