---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Bash, Skill]
---
implement this change in our Node shop, with tests. Customers can use a discount code at checkout. A code takes a percentage or a fixed amount off the cart total, works once per customer, and stops working after its end date. An unknown, used or expired code gives a clear error and leaves the total as it was. The total never goes below zero.
