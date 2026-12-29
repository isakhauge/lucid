# Work is open, done or dropped, and never ends silently

A test of the life cycles with the eyes of a user found the same fault in many places: each skill had its own idea of how work stops. A user who said "stop" after a stage of an expedition got a finished expedition. A Mission could be closed over an open plan. A closed Ticket could not be opened again. Work that was saved only at its end was lost with the window.

One set of rules now holds for all saved work:

1. Work is `open`, `done` or `dropped` in the files, result files too. There is no state for a pause: a pause is `open` with a true `next`.
2. A file whose next move is the user's has the opening line `waits-for: you`, until they have answered.
3. Everything that has ended can be opened again, with the date and the reason in its log.
4. Nothing ends silently while something in it is open. Before a Mission ends, Lucid names each open part and asks. What the user leaves is not changed.
5. When the last open part ends, Lucid compares with the goal. If it is reached, Lucid offers to close the Mission. Otherwise it writes down what is missing.
6. "Continue" and the like always get the same short answer: the goal, when it was last worked on, what is done, what is next, and one question. Lucid starts nothing before the yes, unless the user's words name the step.
7. Work is saved while it is done. A small question or bug still leaves no more files than before: research saves its sources from the first one that does not settle the question, and a diagnosis from the first hypothesis that proves wrong. When the user wants to keep the work, or a Mission for it is open, the question is saved before the first source is read or the first hypothesis is tested, together with each limit and address that the user gave.
8. Only a Ticket has a lock. Its claim holds the ID of the session, so that a session knows its own. For other work, Lucid only says that another session was there today.

`shared/references/workflow-files.md` holds the form for 1 to 3. `references/ending.md` of `workspace-save-result` holds 4, and how a Mission is opened again or gets another goal. It is read only then, so that saving a result stays short. A skill does not repeat these rules: it names only what is its own, such as the two choices "Pause" and "Finish" after a stage.

This changes [ADR 0024](0024-a-mission-can-be-dropped-and-a-merge-is-proven.md), where only a Mission and a Ticket could be `dropped` and the end of a Mission did not look at its parts, and [ADR 0018](0018-handoffs-have-their-own-skill-domain.md): a handoff is `taken` after the user's yes, and not when it is shown.

A test that killed real sessions in the middle of their work found three gaps in rule 7 and one in rule 1, so these hold too:

- A file gets its name only when it is complete. A source counts as saved when it holds text, and its link or a report. `mission.ts` names each one that does not when a session goes on.
- What the user said about the sources stands in the file as `Given:` lines, because the next helper knows only the files.
- `mission.ts` sets the opening lines of a result that exists and the `next` of `mission.md` in one step. A log is written on by hand, so the script also replaces a `next` that names a stage which the log has as over. It changes no other `next`, because only there do the lines of the log prove it. This adds to [ADR 0025](0025-one-script-opens-a-mission.md).

## Considered Options

- **A state `paused`**: rejected. It says nothing that `open` and `next` do not say, and each reader of the files would have to know it.
- **The word "given up" in the files**: rejected. Old files say `dropped`, and both would have to be read for ever.
- **End the open parts together with the Mission**: rejected. The user may want to take one up elsewhere, and a silent change hides what was left undone.
- **A lock for each kind of work**: rejected. Two sessions seldom work on one plan, and a lock that a dead session left behind stops the user more often than it helps.
- **Save every piece of research and every diagnosis from the start**: rejected. A quick question would leave files that nobody asked for.

## Consequences

- Closing a Mission can take one more question.
- A dropped Ticket no longer sets others free without a word: the user decides on each one that waits for it.
- Saving each source by itself takes more steps than saving all at the end, and sources are no longer opened several at a time.
- A dream has a Mission from the moment that its goals are shown, also when the user picks none.
