# Each concern has one Skill Domain, and dependencies point downward

When skills use each other freely, a change in one can break another without a word, and the same rule gets written in several places and drifts apart. So every skill belongs to one Skill Domain, drawn by its output: knowledge, insight, decisions, words, code, git work, Tickets or saved work. A job that two skills need moves to the Skill Domain that owns it, and both Delegate. A rule or a form that two Front Doors need is a Shared File.

Each Skill Domain has a Layer, a number in the Layer Registry `layers.yaml`. A skill links only to its own Skill Domain and to Front Doors of lower Layers.

A Skill Domain has one main Front Door, named after it, and may have extra ones, such as `handoff` in `workspace`. Which skills belong together follows from their concern. How many names a user gets follows from the words that users say.

## Considered Options

- **Links within one Layer, with a check for cycles**: rejected. To compare two numbers is simpler, and makes a cycle impossible.
- **Layer 0 at the top**: rejected. New Skill Domains mostly arrive on top, and each would renumber all others.
- **Exactly one Front Door for each Skill Domain**: rejected. Two that do one job could not merge without the loss of a name that users say.
- **Merge `thinking` and `planning`**: rejected. One ends in insight that no one has to act on, and the other in a decision.

## Consequences

- One job can load several skills, which costs tokens in each session. A rule of one or two lines therefore stands in the body, and only a longer one is a file to read.
- A skill cannot name a Skill Domain above it. It sends the user there by what that skill is for.
- All git work is in `git`, with one exception: the script of `workspace` that opens a Mission also makes its worktree ([ADR 0003](0003-a-mission-holds-all-saved-work-for-one-goal.md)).
- A test checks the Layer of every link.
