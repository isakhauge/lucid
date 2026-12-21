---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:thinking plan: move our billing service to a new data center by 1 June, with no lost invoices. Step 1 copy the database in April, step 2 run both sites side by side in May, step 3 switch the traffic on 31 May. We moved 5 other services before: 3 finished late because firewall rules were missing, and 1 lost records during the copy.
