---
name: expedition-pursue-goal
description: Pursues a goal leg by leg. Internal to lucid:expedition.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the saved log of one leg toward a goal, and candidates for the next question with one recommended
  version: 0.1.0
  status: active
  requires: lucid:workspace lucid:inquiry
---
Input: a goal, or a saved expedition and the user's pick.

A _leg_ is the work on one question, from its rival answers to the candidates for the next one.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it is one question with no goal behind it, or there is no goal yet, say so and stop: the Front Door routes the request. Done when the goal is one sentence.
2. Delegate to `lucid:workspace` to resume the goal's Mission, and open one if there is none. Save every file below through it, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md). The log is `expedition-<topic>.md`. If it exists, start from the log and not from memory. If the request picks one of its candidates, record the pick before any other work: add `Picked: <candidate>`, and under it, for each of the other candidates, a line of its own: `Rejected: <candidate>, because <reason>`. The reason is the user's, or else what its answer would change less than the pick's does. "Not picked" is no reason. Without a pick, offer the candidates that the log left open, as in step 9. Done when the log holds the pick and every rejected candidate, and you know the question of this leg.
3. Without a log, choose the first question: the one that the goal turns on most. Done when it is one question that evidence can answer.
4. Before you look, add to the log the question, at least two rival answers, and what each one predicts that the others do not. Done when each rival names what would count against it.
5. Delegate the question and its rivals to `lucid:inquiry`, as one question to research in sources. Ask for evidence that would separate the rivals. Done when the findings are back.
6. Add to the log, under the date: the evidence with its source, which rivals it weakens and why, what no rival explains, and what failed. Keep earlier entries as they are. Done when each rival has its state: stands, weakened or ruled out.
7. List five candidates for the next question, one from each of these places:
   - a _gap_: something the goal needs that no source answers;
   - a _conflict_: two sources or results that disagree;
   - a _surprise_: evidence that no rival predicted;
   - an _old thread_: a candidate or dead end left earlier in the log, or before a log exists, a part of the goal not yet touched;
   - a _random_ one: take an item of the log by lot, such as with `echo $RANDOM` if you can run commands, and otherwise the item that looks least connected to this leg.

   A place with nothing real in it gets no candidate: say which. For each candidate, name the nearest question already explored, and drop the candidate if its answer would change nothing that one did not. Done when each candidate left names its place and what its answer would change.
8. Recommend the candidate whose answers would change the next step most, not the one listed first and not the current thread by habit. If two legs on one thread brought no new finding, recommend another thread, or a new way to put the question. Save the candidates in the log with the recommendation and its reason, and set its `next` to the pick that is awaited. Done when the log holds them.
9. Reply with the findings of this leg, each with a link to its source, what still stands open, the path of the log, and every candidate with its place, what it would change, and the recommendation. Then ask the user which question comes next: the recommended one first, and the option to stop. A dialog shows four answers at most, so the reply holds the whole list. Done when the question is asked.
10. When the user picks, record the pick and the rejected candidates as in step 2, then go back to step 4. If the user stops, read every thread in the log once, and deliver what the expedition found for the goal, what stayed open and what failed. Then set the log `done`. Without an answer, leave the log `open`. Done when the log says what happens next.
