---
tags: [quality]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning pick a database for our EU healthcare app. The data must stay in the EU. Options: Firestore in us-central1, Postgres on a VM in Frankfurt, or DynamoDB in eu-central-1. The criteria are: data stays in the EU (must-have), operating cost, and how little the team must run itself; they are confirmed.
