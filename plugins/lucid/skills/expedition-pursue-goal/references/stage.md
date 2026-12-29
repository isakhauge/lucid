# One stage

What the stage agent does, or the main conversation when it can start no subagent. Go through the moves in this order.

Work from the files, not from memory, and read of the log only what a move needs. Write to it as you go, so that a stop loses nothing. Ask the user nothing. A question that only they can answer goes into the result, and you go on with what does not wait for it.

The Mission pane reads the line starts of the log, so write them exactly, each on its own line. Headings are free.

- `Goal: <the goal in one sentence>` once, at the top.
- `Given: <the user's words>` below it, for each limit or address that they gave. These lines bind you and each helper.
- `Stage: <number>, <the question of the stage>` opens each stage's entry. In an older log, `Leg:` means the same.
- `Thread: <its name>` stands under each `Stage:` line.
- `Evidence: <claim>, <source>` for each piece of evidence.
- `Candidate: <question>` for each candidate. Repeat the question word for word in its later lines.
- `Recommended: <candidate>, because <reason>` once after them.
- `Picked:`, `Rejected:`, `Dropped:` and `New finding:` as the moves say.

## The moves

- **Set the possible answers**: Before you look, add to the log the `Stage:` line with the question, its `Thread:` line, at least two possible answers, and what each one predicts that the others do not. Older logs call them rivals. If the log holds this stage already, go on after what stands there, and add no second `Stage:` line.
- **Send the question**: Delegate the question and its possible answers to `lucid:inquiry`, as one question to research in sources, with the path of the Mission and each `Given:` line, word for word. Ask for evidence that would separate these answers. Open no source yourself before that: the research opens them one at a time and saves each one.
- **Weigh the evidence**: Check each claim that changes what you think about a possible answer against the passage behind it, and compare the number, the date, the scope and the strength. Mark one that you cannot check `unconfirmed`. Then add to the log, under the date: one `Evidence:` line for each claim, which answers it weakens and why, what none of them explains, and what failed. End the entry with `New finding: yes` or `New finding: no`. It is `no` when the stage changed the state of no answer and found nothing that the log did not hold.
- **List candidates**: Search the log for its headings, for every line start above, and for `Failed:`. Older logs lack some of these lines: read in full each stage that has no `Stage:` or no `Thread:` line, and the whole log if you cannot tell its stages apart. Then list five candidates for the next question, one from each of these places:
  - a _gap_: something the goal needs that no source answers;
  - a _conflict_: two sources or results that disagree;
  - a _surprise_: evidence that no possible answer predicted;
  - an _old thread_: a candidate or dead end left earlier in the log, or before a log exists, a part of the goal not yet touched;
  - a _random_ one: take an item of the log by lot, such as with `echo $RANDOM` if you can run commands, or else the item least connected to this stage.

  A place with nothing real in it gets no candidate and no number. Name it in one line after them, with why nothing in it is real. List every question that the log has explored, on every thread. For each candidate, name the nearest of them, and drop the candidate if its answer would change nothing that one did not. Record it as `Dropped: <candidate>, too near <question>`.
- **Recommend**: Compare what the log holds with the goal. If the goal is reached, the line is `Recommended: Finish, because <the finding that reaches it>`. Otherwise recommend the candidate whose answers would change the next step most, and not the current thread by habit. If a thread's last two stages both say `New finding: no`, recommend another thread, or a new way to put the question, and say why. Save the candidates in the log, each as a `Candidate:` line, then the `Recommended:` line. Then have `lucid:workspace` set `status: open`, `next: pick the question of stage <the next number>` and `waits-for: you`: its script does that in the log and in `mission.md` in one step.
- **Give back**: As the stage agent, end with a result of at most 600 words:
  - whether the goal is reached, and by which finding;
  - the state of each possible answer;
  - up to five findings, those that decide the recommendation first, each with the link to its source and the path of its saved text;
  - what is unconfirmed or failed, and the `New finding:` line;
  - every candidate, with its place and what its answer would change;
  - each place with no candidate, and why;
  - each dropped candidate, with the question that it is too near;
  - the recommendation, with its reason;
  - the path of the log, and any question for the user.
