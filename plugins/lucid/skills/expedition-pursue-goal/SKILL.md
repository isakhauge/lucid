---
name: expedition-pursue-goal
description: Pursues a goal leg by leg. Internal to lucid:expedition.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the saved log of one leg toward a goal, and candidates for the next question with one recommended
  version: 0.1.1
  status: active
  requires: lucid:workspace lucid:inquiry
---
## North star

Each leg changes what the user believes about the goal, or shows that it does not, and the user chooses where to go next with every option in view.

## Terms

- _Leg_: the work on one question, from its rival answers to the candidates for the next one.
- _Thread_: a line of questions that follow from one another.

## Principles

- Rivals come before evidence. An answer with no rival is only confirmed, never tested.
- The log remembers, and the session does not. What is not in the log is lost at the next leg.

## Moves

Input: a goal, or a saved expedition and the user's pick. Check it first. If it is one question with no goal behind it, or there is no goal yet, say so and stop: the Front Door routes the request.

Open the log first, and without one choose the first question. A leg then runs from Set the rivals to Reply, in this order. Close only when the user stops.

- **Open the log**: Delegate to `lucid:workspace` to resume the goal's Mission, and open one if there is none. The log is `expedition-<topic>.md`. If the request picks one of its candidates, record the pick before any other work: add `Picked: <candidate>`, and under it, for each of the other candidates, a line of its own: `Rejected: <candidate>, because <reason>`. The reason is the user's, or else what its answer would change less than the pick's does. Without a pick, there is no new leg: check the candidates that the log left open as List candidates and Recommend say, and go to Reply with what stands in the log. If the user wants to stop, go to Close.

  The Mission panel reads the log by these line starts, each on a line of its own, so write them exactly: `Goal: <the goal in one sentence>` once, at the top; `Leg: <number>, <the question of the leg>` at the start of each leg's entry; `Evidence: <claim>, <source>` for each piece of evidence; `Candidate: <question>` for each candidate; and `Picked:`, `Rejected:`, `Dropped:` and `New finding:` as below. Repeat a candidate's question word for word in its `Picked:`, `Rejected:` or `Dropped:` line. Headings are free.
- **Choose the first question**: Without a log, choose the first question: the one that the goal turns on most.
- **Set the rivals**: Before you look, add to the log the `Leg:` line with the question, at least two rival answers, and what each one predicts that the others do not.
- **Send the question**: Delegate the question and its rivals to `lucid:inquiry`, as one question to research in sources. Ask for evidence that would separate the rivals.
- **Weigh the evidence**: Check each claim that changes what you think about a rival against the passage behind it, and compare the number, the date, the scope and the strength. Mark one that you cannot check `unconfirmed`. Then add to the log, under the date: the leg's thread, the evidence, one `Evidence:` line for each claim, which rivals it weakens and why, what no rival explains, and what failed. End the entry with `New finding: yes` or `New finding: no`. It is `no` when the leg changed no rival's state and found nothing that the log did not hold.
- **List candidates**: List five candidates for the next question, one from each of these places:
  - a _gap_: something the goal needs that no source answers;
  - a _conflict_: two sources or results that disagree;
  - a _surprise_: evidence that no rival predicted;
  - an _old thread_: a candidate or dead end left earlier in the log, or before a log exists, a part of the goal not yet touched;
  - a _random_ one: take an item of the log by lot, such as with `echo $RANDOM` if you can run commands, and otherwise the item that looks least connected to this leg.

  A place with nothing real in it gets no candidate and no number. Name it in one line after the numbered candidates, with why nothing in it is real. List every question that the log has explored, on every thread. For each candidate, name the nearest of them, and drop the candidate if its answer would change nothing that one did not. Record it as `Dropped: <candidate>, too near <question>`, and name it in the reply.
- **Recommend**: Recommend the candidate whose answers would change the next step most, not the one listed first and not the current thread by habit. If the last two legs on one thread both say `New finding: no`, do not recommend that thread as it stands: recommend another thread, or a new way to put the question, and tell the user why. Save the candidates in the log, each as a `Candidate:` line, with the recommendation and its reason, and replace the `next:` line in the opening lines with the pick that is awaited. Do not add a second `next:` line.
- **Reply**: Reply with the findings of this leg, each with a link to its source, what still stands open, the path of the log, and every candidate with its place, what it would change, and the recommendation. Count the five places: each one that has no candidate gets its line with the reason, so that all five are named. Write all of this in one message, the last of the leg, and nothing of it before your last tool call. Then ask the user which question comes next in the same message: the recommended one first, and the option to stop. A dialog shows four answers at most, so the reply holds the whole list.
- **Take the pick**: When the user picks, record the pick and the rejected candidates as in Open the log. Start the next leg fresh: read the log again from its file, and take nothing from memory that it does not hold. Then go to Set the rivals. If the user stops, go to Close. Without an answer, leave the log `open`.
- **Close**: To close, read the whole log once, every thread, the abandoned ones too. Deliver what the expedition found for the goal, and then one line for each thread: its questions, what it found or why it was left, and what stayed open. Name what failed. Save this in the log and set it `done`.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Save every file through `lucid:workspace`, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md).
- Start from the log and not from memory.
- Keep earlier entries as they are.
- "Not picked" is no reason for a rejected candidate.
- Name all five places in the reply, each with its candidate or with why it has none.
- The user picks the next question.
- The question of a leg is one that evidence can answer.
- Each rival names what would count against it, and after the evidence has its state: stands, weakened or ruled out.

## Definition of done

The saved log of one leg toward a goal, with each rival's state, and a reply with the findings, what stands open, the path of the log and the candidates for the next question with one recommended. Stop when the question is asked. When the user stops the expedition, the reply and the log cover every thread, and the log is `done`.
