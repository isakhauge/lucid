# Handoffs have their own Skill Domain

Partly superseded by [ADR 0020](0020-a-skill-domain-can-have-several-front-doors.md): `handoff` keeps its command, its files and its behavior, but it is now an extra Front Door of `workspace`, at Layer 1, and `/lucid:workspace` takes a request for a handoff. [ADR 0026](0026-a-mission-sorts-its-files-by-concern.md) saves a handoff in the Mission of its work, and only one without a Mission in `~/.lucid/handoffs/`.

`workspace-pack-session` wrote a handoff into the system's temporary folder, which the system may empty, and no skill could find it again. A new session had to be given the path. Handoffs now have a Skill Domain of their own, `handoff`, at Layer 2. `handoff-pack-session`, moved from `workspace`, saves each handoff in `~/.lucid/handoffs/`, and `handoff-resume-session` offers the latest or an earlier one and checks it against the project as it stands. This refines [ADR 0011](0011-each-concern-has-one-owner.md): `workspace` keeps the state of a goal while the work goes on, and `handoff` carries one session's work across.

`/lucid:handoff` with no further words lets the session decide. A session that has done work writes a handoff, and one that has not offers the saved ones.

## Considered Options

- **Extend `workspace`**: rejected by the owner, who wants one command named `handoff` for both sides. It would have needed no new Skill Domain.
- **A personal skill outside the Plugin**: rejected. Other users of Lucid would not get it, and the Plugin would still lose its own handoffs.
- **Leave `pack-session` in `workspace` and Delegate to it**: rejected. Handoffs would have two homes.
- **Always ask whether to write or to pick up**: rejected. It costs one more step each time, and the session nearly always shows which one is meant.

## Consequences

- `workspace-pack-session` is now `handoff-pack-session`, and `/lucid:workspace` declines a request for a handoff.
- Handoffs stay until the user deletes them. `handoff-clear-files` deletes the ones that the user confirms.
- `SIZE-005` rises from 6,000 to 6,300 characters, because the new descriptions do not fit in the 44 that were left. Every session pays about 75 more tokens.
- A handoff is notes and not instructions: the session that picks it up runs nothing only because the file says so.
