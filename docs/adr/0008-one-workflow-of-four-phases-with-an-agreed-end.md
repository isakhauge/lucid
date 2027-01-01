# One workflow of four phases, with an end that is agreed at the start

Work with an agent has no natural end: each answer opens new questions, and a reviewer nearly always finds something. So Lucid has one way from an idea to finished work, whose end is agreed first:

1. **Dream** leaves a goal with a finish line: three to five checks, one of which says what must never go wrong.
2. **Explore** leaves facts and possible ways, in at most three rounds. Lucid chooses the questions, and only those that a check waits for. It chooses none of the ways.
3. **Plan** leaves decisions and an ordered list. It asks without a limit, until no question is left or the user says "enough", and the user confirms the summary.
4. **Build** leaves finished work in small pieces. Each ticket has a branch of its own, one review, one repair and one second look, and its merge is asked alone. Somebody who did not build tries the finish line at the end.

A phase with nothing to do is skipped, and a small, clear job goes straight to Build. Only the user moves the finish line. What no check needs goes on the Later list. A script counts the status line of each reply from the files, because a model that counts its own progress guesses.

**The workflow is not proven.** No comparison shows that it finds more, costs less or takes less time than working without it.

## Considered Options

- **Explore without an end, where the user picks each next question**: rejected. Nothing says when the goal is reached.
- **Lucid picks the goal too**: rejected. In research, models left to choose mostly stayed with one goal ([Language Model Goal Selection Differs from Humans'](https://arxiv.org/abs/2603.03295)). That was a game, so for real work it is a warning and not a proof.
- **One phase for exploring and planning**: rejected. Exploring asks sources and planning asks the user, so missing facts would be put to the user as choices.
- **At most four questions in a round of planning**: rejected. Choices that the user would mind were held back or assumed.
- **All tickets on one branch, reviewed at the end**: rejected. The review is large, and the user can merge everything or nothing.
- **Repair until a review finds nothing**: rejected. That does not end by itself.
- **The builder does the final check**: rejected. Whoever built something tries it the way it was meant to be used.

## Consequences

- The user gets more questions, each about something smaller.
- Each ticket of a set installs the project's packages in a worktree of its own, which takes time and room.
- Work goes to subagents where its parts do not depend on each other, such as the questions of a round, or where a judgment has to stay apart, such as the final check. Without subagents, the same agent does the parts in turn, and the fresh eyes are missing.
- If something serious is left after the second look, Lucid stops and asks: a smaller piece, or a decision.
