---
name: expedition-pursue-goal
description: Pursues a goal. Internal to lucid:expedition.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the saved log of one stage toward a goal, and candidates for the next question with one recommended
  version: 0.9.0
  status: active
  requires: lucid:workspace lucid:inquiry
---
## North star

Each stage changes what the user believes about the goal, or shows that it does not, and the user chooses where to go next with every option in view.

## Terms

- _Stage_: the work on one question, from its rivals to the candidates for the next one.
- _Stage agent_: the fresh subagent that does one stage in a context of its own.
- _Thread_: a line of questions that follow from one another.

## Principles

- Rivals come before evidence: an answer with no rival is only confirmed, never tested.
- The log remembers, and the session does not. What is not in the log is lost at the next stage.
- The main conversation lasts the whole expedition, so it holds only the result of each stage. Sources and tool output stay with the stage agent.

## Moves

Input: a goal, or a saved expedition and the user's pick. Check it first. If it is one question with no goal behind it, or there is no goal yet, say so and stop: the Front Door routes the request.

If you were started as the stage agent, do only what [the stage](references/stage.md) says. Otherwise you are the main conversation: go from Open the log to Reply, in this order. Close only when the user stops.

- **Open the log**: Delegate to `lucid:workspace` to resume the goal's Mission, and open one if there is none. The log is `expedition-<topic>.md`, and a new one starts with its `Goal:` line. Search a saved one for the line starts below, and read only the entries you need. If the request picks one of its candidates, record the pick first: add `Picked: <candidate>`, and under it, for each other candidate, `Rejected: <candidate>, because <reason>`. The reason is the user's, or else what its answer would change less than the pick's does. If the last stage has no recommendation yet, it stopped halfway: go on with it in Run the stage. If a saved expedition has neither that nor a pick, there is no new stage: check the candidates left open as List candidates and Recommend in [the stage](references/stage.md) say, and go to Reply.

  The Mission pane reads these line starts, so write them exactly, each on its own line: `Goal: <the goal in one sentence>` once, at the top; `Stage: <number>, <the question of the stage>` to open each stage's entry; `Evidence: <claim>, <source>` for each piece of evidence; `Candidate: <question>` for each candidate; `Recommended: <candidate>, because <reason>` once after them; and `Picked:`, `Rejected:`, `Dropped:` and `New finding:` as the moves say. A search needs one more, under each `Stage:` line: `Thread: <its name>`. Repeat a candidate's question word for word in its later lines. Headings are free. In an older log, `Leg:` means `Stage:`.
- **Choose the first question**: Without a log, choose the one that the goal turns on most.
- **Run the stage**: Start one fresh subagent as the stage agent, one that can load skills and write files, and not a fork of this conversation. Set no model for it, so that it runs on this session's. Tell it to load `lucid:expedition-pursue-goal` with the Skill tool and to do this stage as its stage agent. Give it, in at most 400 words: the full paths of the Mission and the log, the goal, the number and question of the stage, the pick and its reason, each decision of the user that binds it, and what already failed. Give paths, and copy no text from the log. Say in one line that the stage runs. Until it reports back, do none of its work and start no second one.

  If you can start no subagent, say so and do the stage here. If the stage agent fails or stops halfway, say so, and start another that goes on with the same stage from the log. If that one fails too, do the rest here.
- **Check the result**: A summary can misread its source. Before you reply, open the passage behind each finding that decides the recommendation, in the source's saved text in the Mission or behind the link, and compare the number, the date, the scope and the strength. If it does not hold, add to its line in the log "Superseded on <YYYY-MM-DD>: <what holds>". If the recommendation falls with it, add a new `Recommended:` line. A stage that ran here needs no second check. Take a part that the result lacks from the log.
- **Reply**: Reply with the findings of this stage, each with a link to its source, the state of each rival, what still stands open, the path of the log, and every candidate with its place, what it would change, and the recommendation. Name all five places, one with no candidate by its line with the reason, and each dropped candidate with the question that it is too near. Write all of this in one message, the last of the stage, after your last tool call. Ask in it which question comes next: the recommended one first, and the option to stop. If the stage agent left a question, ask that too. A dialog shows four answers at most, so the reply holds the whole list.
- **Take the pick**: When the user picks, record the pick and the rejected candidates as in Open the log, and go to Run the stage with a new stage agent. If the user stops, go to Close. Without an answer, leave the log `open`.
- **Close**: To close, read the whole log once, every thread, the abandoned ones too. Deliver what the expedition found for the goal, and then one line for each thread: its questions, what it found or why it was left, and what stayed open. Name what failed. Save this in the log and set it `done`.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Save every file through `lucid:workspace`, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md).
- Keep earlier entries as they are.
- "Not picked" is no reason for a rejected candidate.
- The question of a stage is one that evidence can answer.
- Each rival names what would count against it, and after the evidence has its state: stands, weakened or ruled out.

## Definition of done

The saved log of one stage toward a goal, with each rival's state, and the reply. Stop when the question is asked, or, when the user stops the expedition, after Close. The stage agent stops when its result is given back.
