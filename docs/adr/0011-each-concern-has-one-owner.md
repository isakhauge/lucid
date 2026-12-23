# Each concern has one owner, and other skills Delegate to it

[ADR 0010](0010-git-does-all-git-work.md) gave all git work one home. The same problem showed in other places: 17 skills each carried the rules for saving and resuming work, while the `workspace` Skill Domain only cleared files, and the rules for claiming and closing a Ticket sat in 6 skills. A concern now belongs to one Skill Domain. When two skills need the same job, the job moves to the Skill Domain that owns it, and they Delegate. When they need the same rule or form, it is a Shared File.

- `workspace` owns saved state. Every skill resumes and saves Workflow Files through `lucid:workspace`.
- `tracking` owns Tickets, in files or in an issue tracker. It is a new Skill Domain at Layer 2. `planning` still decides what the Tickets are.
- `language` owns explaining a concept, which moves from `thinking`, and every Glossary entry, also those of the authoring skills.
- `building` has `lucid:inquiry` find the cause of a bug before it fixes one whose cause is unknown.
- Secrets and personal data follow one Shared File, because it is a rule and not a job.

`workspace` sits at Layer 1, below all its users, so the Layers above it move up by one.

## Considered Options

- **Keep the save and resume rules as a Shared File in each skill**: rejected. The copies stay equal, but each skill still has to apply them itself, and the Skill Domain named after the job does not do it.
- **Leave issues in `git`**: rejected. A tracker such as Jira or Linear has nothing to do with git, and a Ticket in a file needs the same steps as an issue.
- **Merge `inventory` into `authoring`**: rejected. It saves one description, but the map gains nothing, is harder to find, and loses the name `/lucid:inventory`. The map also works outside this repo, and the skills of `authoring` do not.
- **Merge `inventory` into `ask`**: rejected. `ask` has a Portable Export, and the map needs a local Bun server.
- **Merge `thinking` and `planning`**: rejected. One ends in insight and the other in a decision, and the boundary between Skill Domains rests on their output.

## Consequences

- A skill that saves its result loads the `workspace` Front Door and its skills. That costs tokens in each such session, once for each skill.
- The chain has a price. By calculation at 2.5 characters per token, building one saved Ticket and committing it loaded 8 skills and about 22,200 tokens before [#260](https://github.com/isakhauge/lucid/pull/260), of which about 4,900 were six copies of the question rule ([#219](https://github.com/isakhauge/lucid/issues/219)). A rule that fits in one or two lines therefore stands in the body, with its wording kept in one Shared File, and only the skills that need the long version link it. With #260 the same job loaded about 17,300 tokens. [#264](https://github.com/isakhauge/lucid/pull/264) brought the same 8 skills to about 20,500, mostly because `building-implement-change` now links the worktree reference, the ticket reference and the full question rule ([ADR 0019](0019-lucid-edits-in-worktrees.md)). With [#266](https://github.com/isakhauge/lucid/pull/266) they load about 20,600, against 18,900 in 0.8.1. Since #264, a Ticket given by its path whose worktree exists needs only six of them, without `workspace` and `workspace-resume-work`, and about 15,100 tokens. A new worktree loads at least two more skills, and at least 6,000 tokens. The Delegations stay.
- Moved skills have new names.
- The Layers have new numbers, so a Layer named in an older ADR can differ from `layers.yaml`.
