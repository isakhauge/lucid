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

A _leg_ is the work on one question, from its rival answers to the candidates for the next one. A _thread_ is a line of questions that follow from one another.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If it is one question with no goal behind it, or there is no goal yet, say so and stop: the Front Door routes the request. Done when the goal is one sentence.
2. Delegate to `lucid:workspace` to resume the goal's Mission, and open one if there is none. Save every file below through it, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md). The log is `expedition-<topic>.md`. If it exists, start from the log and not from memory. If the request picks one of its candidates, record the pick before any other work: add `Picked: <candidate>`, and under it, for each of the other candidates, a line of its own: `Rejected: <candidate>, because <reason>`. The reason is the user's, or else what its answer would change less than the pick's does. "Not picked" is no reason. Without a pick, there is no new leg: check the candidates that the log left open as steps 7 and 8 say, and go to step 9 with what stands in the log. If the user wants to stop, go to step 11. Done when the log holds the pick and every rejected candidate, and you know the question of this leg.

   The Mission panel reads the log by these line starts, each on a line of its own, so write them exactly: `Goal: <the goal in one sentence>` once, at the top; `Leg: <number>, <the question of the leg>` at the start of each leg's entry; `Evidence: <claim>, <source>` for each piece of evidence; `Candidate: <question>` for each candidate; and `Picked:`, `Rejected:`, `Dropped:` and `New finding:` as below. Repeat a candidate's question word for word in its `Picked:`, `Rejected:` or `Dropped:` line. Headings are free.
3. Without a log, choose the first question: the one that the goal turns on most. Done when it is one question that evidence can answer.
4. Before you look, add to the log the `Leg:` line with the question, at least two rival answers, and what each one predicts that the others do not. Done when each rival names what would count against it.
5. Delegate the question and its rivals to `lucid:inquiry`, as one question to research in sources. Ask for evidence that would separate the rivals. Done when the findings are back.
6. Check each claim that changes what you think about a rival against the passage behind it, and compare the number, the date, the scope and the strength. Mark one that you cannot check `unconfirmed`. Then add to the log, under the date: the leg's thread, the evidence, one `Evidence:` line for each claim, which rivals it weakens and why, what no rival explains, and what failed. End the entry with `New finding: yes` or `New finding: no`. It is `no` when the leg changed no rival's state and found nothing that the log did not hold. Keep earlier entries as they are. Done when each rival has its state: stands, weakened or ruled out.
7. List five candidates for the next question, one from each of these places:
   - a _gap_: something the goal needs that no source answers;
   - a _conflict_: two sources or results that disagree;
   - a _surprise_: evidence that no rival predicted;
   - an _old thread_: a candidate or dead end left earlier in the log, or before a log exists, a part of the goal not yet touched;
   - a _random_ one: take an item of the log by lot, such as with `echo $RANDOM` if you can run commands, and otherwise the item that looks least connected to this leg.

   A place with nothing real in it gets no candidate and no number. Name it in one line after the numbered candidates, with why nothing in it is real. List every question that the log has explored, on every thread. For each candidate, name the nearest of them, and drop the candidate if its answer would change nothing that one did not. Record it as `Dropped: <candidate>, too near <question>`, and name it in the reply. Done when each candidate left names its place and what its answer would change.
8. Recommend the candidate whose answers would change the next step most, not the one listed first and not the current thread by habit. If the last two legs on one thread both say `New finding: no`, do not recommend that thread as it stands: recommend another thread, or a new way to put the question, and tell the user why. Save the candidates in the log, each as a `Candidate:` line, with the recommendation and its reason, and replace the `next:` line in the opening lines with the pick that is awaited. Do not add a second `next:` line. Done when the log holds them.
9. Reply with the findings of this leg, each with a link to its source, what still stands open, the path of the log, and every candidate with its place, what it would change, and the recommendation. Count the five places: each one that has no candidate gets its line with the reason, so that all five are named. Write all of this in one message, the last of the leg, and nothing of it before your last tool call. Then ask the user which question comes next in the same message: the recommended one first, and the option to stop. A dialog shows four answers at most, so the reply holds the whole list. Done when the question is asked.
10. When the user picks, record the pick and the rejected candidates as in step 2. Start the next leg fresh: read the log again from its file, and take nothing from memory that it does not hold. Then go to step 4. If the user stops, go to step 11. Without an answer, leave the log `open`. Done when the log says what happens next.
11. To close, read the whole log once, every thread, the abandoned ones too. Deliver what the expedition found for the goal, and then one line for each thread: its questions, what it found or why it was left, and what stayed open. Name what failed. Save this in the log and set it `done`. Done when the reply and the log cover every thread.
