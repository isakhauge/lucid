---
name: expedition-pursue-goal
description: Pursues a goal. Internal to lucid:expedition.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the saved log of one stage toward a goal, and candidates for the next question with one recommended
  version: 0.10.0
  status: active
  requires: lucid:workspace lucid:inquiry
---
## North star

Each stage changes what the user believes about the goal, or shows that it does not, and the user chooses where to go next with every option in view.

## Terms

- _Stage_: the work on one question, from its possible answers to the candidates for the next one.
- _Stage agent_: the fresh subagent that does one stage in a context of its own.
- _Thread_: a line of questions that follow from one another.

## Principles

- Two possible answers come before evidence: one alone is only confirmed, never tested.
- The log remembers, and the session does not. What is not in the log is lost at the next stage.
- The main conversation lasts the whole expedition, so it holds only the result of each stage. Sources and tool output stay with the stage agent.

## Moves

Input: a goal, or a saved expedition and the user's pick. Check it first. If it is one question with no goal behind it, or there is no goal yet, say so and stop: the Front Door routes the request.

If you were started as the stage agent, do only what [the stage](references/stage.md) says. Otherwise you are the main conversation: go from Open the log to Reply, in this order. Close only when the user says to finish: a plain "stop" is a pause.

- **Open the log**: Delegate to `lucid:workspace` to resume the goal's Mission, and open one if there is none. If the user only said to go on, it has asked them already: ask nothing again, and start nothing before their yes. The log is `expedition-<topic>.md`, and a new one starts with the line `Goal: <the goal in one sentence>` and a line `Given: <their words>` for each limit or address from the user, later ones too. Search a saved one for the line starts in [the stage](references/stage.md), and read only what you need. Then:
  - If the request picks a question, record the pick as Take the pick says.
  - If the last stage has no recommendation yet, it stopped halfway: go on with it in Run the stage.
  - If it has a stage but no pick, start none: check the candidates left open as List candidates and Recommend in the stage say, and go to Reply.

  Before a new stage in a log that is `done`, open it again as the workflow file rule says.
- **Choose the first question**: Without a stage in the log, choose the one that the goal turns on most.
- **Run the stage**: Start one fresh subagent as the stage agent, no fork of this conversation, that can load skills and write files. Set no model for it, so it runs on this session's. Tell it to load `lucid:expedition-pursue-goal` with the Skill tool and to do this stage as its stage agent. Give it, in at most 400 words: the full paths of the Mission and the log, the goal, the number and question of the stage, the pick and its reason, each `Given:` line word for word, each other decision that binds it, and what already failed. Copy nothing else from the log: give paths. Say in one line that it runs. Until it reports back, do none of its work and start no second one.

  Without subagents, say so and do the stage here. If the stage agent fails or stops halfway, say so, and start one more that goes on from the log. If that fails too, do it here.
- **Check the result**: A summary can misread its source. Before you reply, open the passage behind each finding that decides the recommendation, in the source's saved text in the Mission or behind the link, and compare the number, the date, the scope and the strength. If it does not hold, add to its line in the log "Superseded on <YYYY-MM-DD>: <what holds>". If the recommendation falls with it, add a new `Recommended:` line. A stage that ran here needs no second check. Take a part that the result lacks from the log.
- **Reply**: If the goal is reached, say so first, with the finding that reaches it. Then reply with the findings of this stage, each with a link to its source, the state of each possible answer, what still stands open, the path of the log, and every candidate with its place, what it would change, and the recommendation. Name all five places, one with no candidate by its reason, and each dropped candidate with the question that it is too near. Write all of this in one message, the last of the stage, after your last tool call. Ask in it what comes next, with the recommended choice first: the candidates, "Pause, it stays open" and "Finish, write the summary". A dialog shows four answers at most, so it gets the best two candidates. If the stage agent left a question, ask that too.
- **Take the pick**: Add `Picked: <candidate>`, and under it, for each other candidate, `Rejected: <candidate>, because <reason>`. The reason is the user's, or else what its answer would change less than the pick's does. Have `lucid:workspace` set `next: run stage <number>: <the pick>` without `waits-for`, and go to Run the stage with a new stage agent. If the user pauses or stops, leave the log `open`, and say that the same command goes on later. Only when they say to finish, go to Close.
- **Close**: Read the whole log once, also the abandoned threads. Deliver what the expedition found for the goal, and then one line for each thread: its questions, what it found or why it was left, and what stayed open. Name what failed. Save this in the log and set it `done`. If the user is not closing the Mission already, compare with its goal: have `lucid:workspace` offer to close it if the goal is reached, or save what is missing as its `next`.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Save every file through `lucid:workspace`, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md).
- Keep earlier entries as they are.
- "Not picked" is no reason for a rejected candidate.
- The question of a stage is one that evidence can answer.
- Each possible answer names what would count against it, and after the evidence has its state: stands, weakened or ruled out.

## Definition of done

The saved log of one stage toward a goal, with the state of each answer, and the reply. Stop when the question is asked, or, when the user finishes the expedition, after Close. The stage agent stops when its result is given back.
