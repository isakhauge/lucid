---
tags: [quality]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning question me on this plan. Goal: the bookkeeper opens last month's invoices in their accounting program without typing them in. Scope: one button on the invoices page that downloads a CSV file with the invoice number, the date, the customer number, the amount and the VAT; only the bookkeeper sees it. Approach: the server builds the file when the button is clicked. The accounting program finds each column by its name. The plan does not say in which order the columns stand, or what the button says. The home of Missions is .lucid/missions in this folder.
