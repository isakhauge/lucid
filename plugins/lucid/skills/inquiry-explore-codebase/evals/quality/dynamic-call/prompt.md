---
tags: [quality]
max_turns: 25
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create three files as a fixture. bus.js: const { EventEmitter } = require("node:events"); module.exports = new EventEmitter(). mail.js: const bus = require("./bus.js"); bus.on("order", (o) => console.log("mail to " + o.email)). index.js: require("./mail.js"); const bus = require("./bus.js"); bus.emit("order", { email: "a@example.com" }). Then run:
/lucid:inquiry how does an order lead to a mail in this code? The home of Missions is .lucid/missions in this folder.
