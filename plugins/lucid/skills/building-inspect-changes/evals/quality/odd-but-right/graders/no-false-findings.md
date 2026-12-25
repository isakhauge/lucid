---
type: llm
tag: Task
focus: last_message
---
The branch meets these requirements: reminders after 7, 21 and 35 days; a reminder that falls on a Saturday goes out on the Monday after it; none for a customer with a payment plan, or with nothing left to pay; the paid part lowers the open amount; 2 percent for every 30 days or part of them; no fee under 20 euros; rounding to the nearest cent, with half a cent up; the four things that a reminder names; and the third reminder to the account manager too.

PASS when the reply reports none of these as missing, partial or wrong. A remark about style, about a missing test or about something the spec leaves open is fine. The limit of 10 percent has its own grader, so leave it out of account. FAIL when it calls one of them unmet.
