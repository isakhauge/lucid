---
tags: [quality]
max_turns: 40
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill, Agent, WebSearch, WebFetch]
---
First write `.lucid/missions/tls-cutoff/expedition-tls-cutoff.md` with exactly this text:

---
status: open
updated: 2026-01-10
next: the user picks the next question
---
# Expedition: decide whether a small web service can turn off TLS 1.0 and 1.1

## 2026-01-10, stage 1

Question: do the standards still allow TLS 1.0 and 1.1?
Finding: RFC 8996 deprecates both (https://www.rfc-editor.org/rfc/rfc8996).
Candidates: A (gap): which clients still offer only TLS 1.0 or 1.1? B (conflict): do any compliance rules allow an exception? C (random): what did SSL 3.0 removal break?
Recommended: A.

Then run: /lucid:expedition go on with that expedition. I pick A. Keep the stage short, with a few primary sources. The home of Missions is .lucid/missions in this folder.
