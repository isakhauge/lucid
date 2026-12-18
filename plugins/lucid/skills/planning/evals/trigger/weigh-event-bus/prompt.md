---
tags: [trigger]
max_turns: 10
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning should we use RabbitMQ, Kafka or SQS for order events? We run on AWS, the team is four people, and we expect about 200 events per second. The criteria are little operations work, cost at that rate and delivery guarantees; they are confirmed.
