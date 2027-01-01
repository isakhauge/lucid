# A Mission holds all saved work for one goal

A goal can take days and touch several repos, and the next session, or another agent, knows only what was saved. So each goal gets one folder outside the project, a Mission, in `~/.lucid/missions/`. It holds the goal, its records, research, plans, Tickets, Artifacts, handoffs and worktrees, sorted into folders by concern, and any agent can go on from its files alone.

- **Records are added to and not rewritten.** Only the opening lines are replaced, such as the status and the next step. What no longer holds is marked as superseded.
- **Work is open, done or dropped.** A pause is open, with a next step. Everything that ended can be opened again, and nothing ends silently while a part of it is open.
- **One goal, one Mission.** Before a new one opens, the open ones of the same repo are compared with it.
- **A result that is complete in its reply is saved only for a reason**, so that a small question leaves no file.
- **One script opens a Mission, makes its worktree and saves a result**, because no step of that needs judgment. It overwrites no result, deletes nothing and asks nothing: what only the user can settle, it refuses with the reason.
- **Only the user gives up or deletes a Mission.**

## Considered Options

- **A folder for each session**: rejected. A goal of five days would lie in five folders.
- **Saved work in the project**: rejected. A goal can span repos, and the next agent would have to know which one came first.
- **A Mission for every use of Lucid**: rejected. Each small request would leave a folder behind.
- **A state for a pause**: rejected. It says nothing that "open" and a next step do not say.
- **A lock for every kind of work**: rejected. Only a Ticket has one, because a lock that a dead session left behind stops the user more often than it helps.

## Consequences

- Lucid writes outside the project, so an agent may ask for permission, and a backup of the project does not hold the records.
- Records grow. Research on agent memory found that notes which a model keeps rewriting lose their value ([Useful Memories Become Faulty](https://arxiv.org/abs/2605.12978)). Most of its numbers come from puzzles, so the effect here is an inference.
- To delete a Mission can delete code. It is refused while a checkout in it holds uncommitted work, or unmerged work in a Mission that was not given up.
- `mission.md` lists the IDs of its sessions, and no text from a chat.
- Without Bun, an agent takes the steps of the script by hand.
- A Mission keeps the layout that it began with. An older one is read as it is, and nothing in it is moved.
