---
tags: [quality]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
First create booking.js as a fixture: export const cancel = (b, now) => { if (b.state === "boarded") throw new Error("too late"); const free = b.departure - now > 86400000; return { ...b, state: "canceled", fee: free ? 0 : b.price * 0.5 }; }. Then run:
/lucid:inquiry which domain concepts does booking.js hold? The home of Missions is .lucid/missions in this folder.
