# Expedition and Dream are two Skill Domains

No skill chooses the next question or helps a user find a goal worth the effort: `inquiry-research-field` ends with a list of gaps. Lucid gets two Skill Domains for this, split by their output, as every boundary between Skill Domains is. `dream` ends in a goal worth pursuing. It draws out what the user cares about, offers goals from modest to wildly ambitious, and stops when the user picks one. `expedition` pursues a goal and ends in findings. After each stage it offers candidates for the next question, recommends one, and the user picks. A goal from `dream` starts an `expedition`, so `dream` sits on a higher Layer, and both sit above `planning`, `thinking` and `inquiry`, which they use ([ADR 0008](0008-domain-layering.md)). The skills they build on are improved first, then comes `expedition`, then `dream`.

## Considered Options

- **One Skill Domain, with dreaming as its opening phase**: rejected. It is simpler and needs one description less, but it would have two outputs, and Dream would lose its own command.
- **A skill inside `inquiry`**: rejected. `inquiry` may not Delegate to `planning` or `thinking`, which sit on higher Layers.
- **Dream in charge for the whole way, raising the goal after every stage**: rejected. The work would be hard to finish and hard to test.
- **Lucid picks the next question itself, within a budget**: rejected. In research, models left to choose mostly stayed with one goal ([Language Model Goal Selection Differs from Humans'](https://arxiv.org/abs/2603.03295)). That was a game, so for real work it is a warning and not a proof.

## Consequences

- `ask` moves to a higher Layer, because it must be able to suggest both Front Doors.
- The descriptions of all skills stand at 4,964 of the 5,000 characters that `SIZE-005` allows. Those of the Internal Skills are trimmed to make room.
- The design of `expedition` is unproven. It ships only when it beats `inquiry-research-field` on at least two of three topics, at an equal token budget, judged by the user without knowing which is which.
- An expedition needs the user after every stage, so it does not run unattended.
- 2026-12-21: the comparison is done, and `expedition` won 1 of 3 topics. Both Skill Domains were merged into `main` all the same, with [#120](https://github.com/isakhauge/lucid/pull/120), so an install from `main` holds them. The README and the CHANGELOG say that the design is not proven.
- 2026-12-23: the text above says that both use `planning`, `thinking` and `inquiry`. As built, `expedition` Delegates to `workspace` and `inquiry`. `dream` Delegates only to `workspace`, and names `expedition` in the offer it ends with. The Layers still hold, and [`layers.yaml`](../../plugins/lucid/skills/inventory/assets/layers.yaml) has them.
- 2026-12-23: the reason given above against a skill inside `inquiry`, that it may not Delegate to `planning` or `thinking`, is out of date, because `expedition` as built uses neither. The decision stands.
