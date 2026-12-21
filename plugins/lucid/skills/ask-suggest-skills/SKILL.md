---
name: ask-suggest-skills
description: Suggests Front Doors that fit a request. Internal to lucid:ask.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the Front Doors that fit a request, each with why and how to start it
  version: 0.2.0
  status: active
  requires: lucid:authoring lucid:building lucid:dream lucid:expedition lucid:git lucid:inquiry lucid:inventory lucid:language lucid:planning lucid:thinking lucid:tracking lucid:workspace
---
Input: a task, goal or question in the user's words.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If the user wants the task done rather than a skill named, say so and stop: the Front Door routes the request. Done when the input asks which skill fits.
2. Read [the Front Door catalog](references/front-doors.md). It lists every other Front Door of the Plugin with its description. Done when you know each Front Door's job and triggers.
3. Restate the request in one sentence, as the outcome the user wants. If the request is too vague to match, ask one question about the outcome, and wait. Done when the outcome is clear.
4. Match the outcome to the catalog. Keep each Front Door whose description covers it, at most three, best fit first. A request that spans steps, such as questioning a plan and then turning it into tickets, gets one Front Door per step, in order. Done when you have the list, or know that none fits.
5. Deliver. For each Front Door: its slash command with the input it needs (`/lucid:<name> <input>`), and one line on why it fits. If none fits, say that no Lucid skill covers the request. Start none of them. Done when the reply holds the list, or says that none fits.
