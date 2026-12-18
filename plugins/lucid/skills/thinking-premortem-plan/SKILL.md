---
name: thinking-premortem-plan
description: Premortems a plan by assuming it failed, and works back to the likely causes of the failure.
disable-model-invocation: true
argument-hint: "[the plan, or a file that holds it]"
metadata:
  domain: thinking
  task-type: judgment
  deliverable: the likely causes of failure, worked back from an assumed failure
  version: 0.1.0
  status: active
---
Input: a plan with a goal and steps, as text or as a file.

1. Classify the input. If it is an idea with no steps yet, name `thinking-critique-idea` and stop. If something has already failed and the user needs its cause, name `inquiry-diagnose-bug` and stop. Done when the input is a plan with a goal.
2. Read the plan and every file it names. State the goal, the date or event at which the plan is judged, and the steps. If the plan has no goal, ask the user for it once. Done when the goal, the judgment point and the steps are stated.
3. Assume failure. Write "It is <judgment point>, and the plan failed", and describe the failure in two concrete sentences. Done when the failure is concrete enough to measure.
4. Work back to the causes. Look from each of these angles: people and ownership, technology, dependencies and outside events, scope and time, and the plan's own assumptions. Write each cause in one line, and name the step it hits. Done when at least six causes are listed, each one tied to a step.
5. Rank the causes by likelihood and impact, each as high, medium or low. Mark each cause as backed by evidence or as a guess. Done when every cause is ranked.
6. For the three top causes, give an early warning sign and a cheap way to prevent or test the cause. Done when each top cause has both.
7. Report the failure statement, the ranked causes in a table, and the warning signs and preventions. Do not change the plan. Done when the reply holds the table.
