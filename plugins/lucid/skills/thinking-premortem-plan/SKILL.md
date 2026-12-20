---
name: thinking-premortem-plan
description: Premortems a plan by assuming it failed. Internal to lucid:thinking.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the likely causes of failure, worked back from an assumed failure
  version: 0.3.0
  status: active
---
Input: a plan with a goal and steps, as text or as a file.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it is an idea with no steps yet, or if something has already failed and the user needs its cause, say so and stop: the Front Door routes the request. Done when the input is a plan with a goal.
2. Read the plan and every file it names. State the goal, the date or event at which the plan is judged, and the steps. If the plan has no goal, ask the user for it once. Done when the goal, the judgment point and the steps are stated.
3. Assume failure. Write "It is <judgment point>, and the plan failed", and describe the failure in two concrete sentences. Done when the failure is concrete enough to measure.
4. Work back to the causes. Look from each of these angles: people and ownership, technology, dependencies and outside events, scope and time, and the plan's own assumptions. Write each cause in one line, name the step it hits, and give its basis: "evidence" with the fact or figure that points to it, otherwise "guess". Go through the facts and figures of the plan, and name each one as evidence in the cause it points to, also when the risk looks small. Done when at least six causes are listed, each one with its step and its basis, and every figure of the plan that points to a risk stands in a cause.
5. Compare each cause with similar past cases, before you rank anything. Name the cases, and how often this cause hit them, such as "2 of our last 5 releases". Take them from the plan, the project's files and history, or a source you opened, and name that source. Write "guess" in front of a case or a number that comes from memory, and "guess, no similar case known" when you have none. Done when every cause has its comparison with a source, or the word "guess".
6. Rank the causes by likelihood and impact, each as high, medium or low. Start the likelihood from the comparison. If this plan differs from those cases, move it and say why in a few words. Keep the basis from step 4: a cause can have evidence in the plan while its comparison is a guess. Done when every cause is ranked.
7. For the three top causes, give an early warning sign and a cheap way to prevent or test the cause. Done when each top cause has both.
8. Report the failure statement, the ranked causes in a table with one column for the basis and one for the similar cases, and the warning signs and preventions. Do not change the plan. Done when the reply holds the table.
