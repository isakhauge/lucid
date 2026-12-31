---
name: exploring-pursue-goal
description: Pursues a goal. Internal to lucid:exploring.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: the facts and the possible ways for a goal, found in at most three rounds of questions, with none chosen
  version: 0.11.0
  status: active
  requires: lucid:workspace lucid:inquiry lucid:planning
---
## North star

Every fact that a check of the finish line waits for is found, or is named as a choice or an assumption, and the user was asked for none of them.

## Terms

- _Round_: one to five questions that do not depend on each other, answered at the same time.
- _Trial_: a quick try on a copy, in `scratch/<name>/` of the Mission.

## Principles

- A question that no check waits for is interesting and not needed. Letting it in is how an exploration never ends.
- Two possible answers come before evidence: one alone is only confirmed, never tested.
- The log remembers, and the session does not.

## Moves

Input: a goal with a finish line, one question that a plan or a build sent back, or a saved exploration or expedition. Check it first. If there is no goal or no finish line, say so and stop: the Front Door routes the request. To say where a saved log stands, neither is needed.

Take the moves in this order. For one question that was sent back, take only Open the log, Answer them and Check and record for that question, without a new `Round:` line, and give the answer.

- **Open the log**: Delegate to `lucid:workspace` to resume the goal's Mission, or to open one with its finish line. If the user only said to go on, it has asked them already: ask nothing again, and start nothing before their yes. The log is `exploration-<topic>.md`. Write its line starts exactly, each on its own line, because a script and the Mission pane count them:
  - `Goal: <the goal in one sentence>` and `Given: <the user's words>` for each limit or address that they gave;
  - `Round: <number>`, then `Question: <question>` for each question let in. Repeat it word for word in its later line;
  - `Evidence: <claim>, <source>` and `Answered: <question>, <the answer>`;
  - `Way: <a possible way>, <what speaks for it and against it>`;
  - `Decision: <question>, <the possible answers>` and `Assumed: <question>, <the assumption and why>`.

  In a log that stopped halfway, answer the questions that no later line closes, in the same round. For an `expedition-<topic>.md`, do as [the older log](references/older-logs.md) says.
- **Let questions in**: In round 1, one question is the finish line itself, where it can be tried: which checks pass today, and what stops the others? For every question, name the check that it blocks, and at least two possible answers with the work that each one leads to. Let it in only when it blocks a check and these answers lead to different or additional work. Two questions with one answer are one question. One that depends on another waits for the next round. What only the user can choose is a `Decision:`. What no check needs goes on the Later list. Save the round, and ask for no pick.
- **Answer them**: One message tells the user and starts the work. It opens with text, not only a thought: the status line, then each question word for word, with the check that it blocks and why you chose it. In that same message, start one fresh subagent for each question, all at the same time, with no model set. Give each one, in at most 300 words: its question, its possible answers, the check, each `Given:` line word for word, and the path of the Mission. It has `lucid:inquiry` research the question, or runs a trial. It asks the user nothing, changes no file of the project, saves nothing in the Mission but its trial, also not through `lucid:inquiry`, and gives back, in at most 200 words, the answer, the evidence with its sources, and what it could not check. Without subagents, say so and take the questions one after another here. If one fails, say so, and start it once more.
- **Check and record**: A summary can misread its source. Open the passage or the output behind each answer that changes the work, and compare the number, the date, the scope and the strength. Mark what you cannot check `unconfirmed`. Then write the `Evidence:` and `Answered:` lines, and have `lucid:workspace` mark each check that passes, with its proof. Delete the trials, once what they ran and showed is in the log.
- **Go on or stop**: Let new questions in by the same rule, and start the next round without asking. Stop when no question is open, after round 3, or when the user says that it is enough.
- **Hand over**: Turn each open question into a `Decision:` when the user has to choose, or into an `Assumed:` line. Write the `Way:` lines. Have `lucid:workspace` set the log `done`, with `next: plan from exploration-<topic>.md`. Reply with the status line, which checks pass and what the others need, the facts with links to their sources, the ways with none recommended, the decisions and the assumptions, the Later list, what failed or is unconfirmed, and the path of the log. End with the next command: `/lucid:planning exploration-<topic>.md`. If nothing is left to decide, say instead that it can be built. If every check passes already, have `lucid:workspace` offer to close the Mission.

If the user says to stop, that is a pause: leave the log `open`, and say that the same command goes on later. If they give it up, have `lucid:workspace` set the log `dropped`, with the reason.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- At most three rounds. Choose none of the ways and recommend none.
- Change no file of the project, in a trial or anywhere else.
- Save every file through `lucid:workspace`, as [the workflow file rule](references/workflow-files.md) says, and follow [the secrets rule](references/secrets.md). Keep earlier entries as they are.

## Definition of done

The saved log with the facts and the possible ways for a goal, none chosen, each question closed, and the reply of Hand over; or the one answer. Stop then, or when the user pauses.
