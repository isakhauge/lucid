---
name: expedition-pursue-goal
description: Pursues a goal. Internal to lucid:expedition.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the saved log of one stage toward a goal, and candidates for the next question with one recommended
  version: 0.5.0
  status: active
  requires: lucid:workspace lucid:inquiry
---
## North star

Each stage changes what the user believes about the goal, or shows that it does not, and the user chooses where to go next with every option in view.

## Terms

- _Leg_: the work on one question, from its rival answers to the candidates for the next one.
- _Thread_: a line of questions that follow from one another.

## Principles

- Rivals come before evidence: an answer with no rival is only confirmed, never tested.
- The log remembers, and the session does not. What is not in the log is lost at the next stage.

## Moves

Input: a goal, or a saved expedition and the user's pick. Check it first. If it is one question with no goal behind it, or there is no goal yet, say so and stop: the Front Door routes the request.

A stage runs from Set the rivals to Reply, in this order. Close only when the user stops.

- **Open the log**: Delegate to `lucid:workspace` to resume the goal's Mission, and open one if there is none. The log is `expedition-<topic>.md`. If the request picks one of its candidates, record the pick first: add `Picked: <candidate>`, and under it, for each other candidate, `Rejected: <candidate>, because <reason>`. The reason is the user's, or else what its answer would change less than the pick's does. Without a pick, there is no new stage: check the candidates left open as List candidates and Recommend say, and go to Reply.

  The Mission pane reads these line starts, so write them exactly, each on its own line: `Goal: <the goal in one sentence>` once, at the top; `Stage: <number>, <the question of the stage>` to open each stage's entry; `Evidence: <claim>, <source>` for each piece of evidence; `Candidate: <question>` for each candidate; `Recommended: <candidate>, because <reason>` once after them; and `Picked:`, `Rejected:`, `Dropped:` and `New finding:` as below. Repeat a candidate's question word for word in its `Picked:`, `Rejected:` or `Dropped:` line. Headings are free. In an older log, `Leg:` means `Stage:`.
- **Choose the first question**: Without a log, choose the one that the goal turns on most.
- **Set the rivals**: Before you look, add to the log the `Stage:` line with the question, at least two rival answers, and what each one predicts that the others do not.
- **Send the question**: Delegate the question and its rivals to `lucid:inquiry`, as one question to research in sources. Ask for evidence that would separate the rivals.
- **Weigh the evidence**: Check each claim that changes what you think about a rival against the passage behind it, and compare the number, the date, the scope and the strength. Mark one that you cannot check `unconfirmed`. Then add to the log, under the date: the stage's thread, one `Evidence:` line for each claim, which rivals it weakens and why, what no rival explains, and what failed. End the entry with `New finding: yes` or `New finding: no`. It is `no` when the stage changed no rival's state and found nothing that the log did not hold.
- **List candidates**: List five candidates for the next question, one from each of these places:
  - a _gap_: something the goal needs that no source answers;
  - a _conflict_: two sources or results that disagree;
  - a _surprise_: evidence that no rival predicted;
  - an _old thread_: a candidate or dead end left earlier in the log, or before a log exists, a part of the goal not yet touched;
  - a _random_ one: take an item of the log by lot, such as with `echo $RANDOM` if you can run commands, or else the item least connected to this stage.

  A place with nothing real in it gets no candidate and no number. Name it in one line after them, with why nothing in it is real. List every question that the log has explored, on every thread. For each candidate, name the nearest of them, and drop the candidate if its answer would change nothing that one did not. Record it as `Dropped: <candidate>, too near <question>`, and name it in the reply.
- **Recommend**: Recommend the candidate whose answers would change the next step most, and not the current thread by habit. If a thread's last two stages both say `New finding: no`, recommend another thread, or a new way to put the question, and tell the user why. Save the candidates in the log, each as a `Candidate:` line, then the `Recommended:` line, and replace the opening `next:` line with the pick that is awaited. Add no second one.
- **Reply**: Reply with the findings of this stage, each with a link to its source, what still stands open, the path of the log, and every candidate with its place, what it would change, and the recommendation. Name all five places, one with no candidate by its line with the reason. Write all of this in one message, the last of the stage, after your last tool call. Ask in it which question comes next: the recommended one first, and the option to stop. A dialog shows four answers at most, so the reply holds the whole list.
- **Take the pick**: When the user picks, record the pick and the rejected candidates as in Open the log. Start the next stage fresh: read the log again from its file, and take nothing from memory. Then go to Set the rivals. If the user stops, go to Close. Without an answer, leave the log `open`.
- **Close**: To close, read the whole log once, every thread, the abandoned ones too. Deliver what the expedition found for the goal, and then one line for each thread: its questions, what it found or why it was left, and what stayed open. Name what failed. Save this in the log and set it `done`.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Save every file through `lucid:workspace`, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md).
- Keep earlier entries as they are.
- "Not picked" is no reason for a rejected candidate.
- The question of a stage is one that evidence can answer.
- Each rival names what would count against it, and after the evidence has its state: stands, weakened or ruled out.

## Definition of done

The saved log of one stage toward a goal, with each rival's state, and the reply. Stop when the question is asked, or, when the user stops the expedition, after Close.
