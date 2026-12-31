# One workflow of four phases, with an end that is agreed at the start

An expedition had no end. Each stage closed with candidates for the next question, one of them taken by lot, and the user picked one. So each answer made new questions, one at a time, and nothing said when the goal was reached. Lucid also had no rule for what comes after a dream, an expedition or a plan.

Lucid now has one way from an idea to finished work, in four phases. Each has its own Front Door, and is named by what it leaves behind:

1. **Dream** leaves a goal with a finish line: three to five checks, one of which says what must never go wrong, and what is out. A user who has a goal already gets only the finish line.
2. **Explore** leaves facts and possible ways, and chooses none. It takes at most three rounds. Each round answers several questions at the same time, and Lucid chooses them. A question gets in only when it blocks a check and its possible answers lead to different or additional work. What is open after the third round becomes a decision for the user or a stated assumption.
3. **Plan** leaves decisions and an ordered list.
4. **Build** leaves finished, checked work.

A phase with nothing to do is skipped, and a small, clear job goes straight to Build. Only the user moves the finish line. What no check needs goes on the Later list of the Mission, with what goes wrong if it waits. Each reply opens with a status line that a script counts from the files, because a model that counts its own progress guesses. When the user says "go on until you need me", Lucid takes its own recommendations, and still stops before a merge, publishing, deleting, a cost or a new finish line.

`expedition` is renamed to `exploring`, and `expedition-pursue-goal` to `exploring-pursue-goal`. `shared/references/phases.md` holds the rule, and the four Front Doors link to it.

This amends [ADR 0013](0013-expedition-and-dream-are-two-skill-domains.md): the two Skill Domains stay, with another border. Finding out when a goal is reached now belongs to `dream`, also for a goal that the user brings. In 0013, the user picks each next question, because models left to choose mostly stayed with one goal. Here the finish line does that work: Lucid chooses among questions, and cannot choose the goal.

It also replaces the fourth case of [ADR 0014](0014-skills-name-where-work-goes-to-a-subagent.md), a whole stage in one subagent. The questions of a round do not depend on each other, so each one gets a subagent of its own, which is the first case of that ADR.

**The workflow is not proven yet.** No comparison shows that it finds as much as an expedition did, or that it takes less time.

## Considered Options

- **Keep both commands, `expedition` for open questions and `exploring` for a goal with an end**: rejected. Both would find facts for a goal, so a user would have to know the difference before the first question, and the one without an end would keep its fault.
- **One phase for exploring and questioning**: rejected. Exploring asks sources and trials, and planning asks the user. In one phase, facts that are still missing would be put to the user as choices, and the user would have to be there the whole time.

## Consequences

- `/lucid:expedition` still works for one Release. It says the new name and starts exploring. The next Release deletes it, as every deprecated skill, together with its place in `layers.yaml`. The tests that name it go in the same pull request.
- For that time, `FD-004` lets a deprecated Front Door name its successor in its own Skill Domain. The export to other surfaces leaves the old command out.
- A finished expedition stays readable, and its log is not changed. An open one can still go on: Lucid settles the finish line first, and then the user hands it over, goes on or gives it up. The Mission pane reads both logs.
- `planning` and `building` sit on lower Layers than `dream` and `exploring`, so they cannot name them. They send a user there by what the Front Door's description says.
- An exploration does not need the user between its rounds.
