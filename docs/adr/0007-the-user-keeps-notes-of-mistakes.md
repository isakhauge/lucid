# The user keeps notes of what the skills got wrong

A rule for one odd result is noise for all others, but a complaint that is forgotten makes the second one look like the first. So `authoring` offers to keep a short note in `~/.lucid/mistakes.md`: the date, the skill, what happened and what the user wanted. A second note of the same kind makes it a pattern, and only a pattern, or the user's own request, changes a skill.

The user sees each note word for word and approves it. It is in general words, without text from their work, it stays on their computer, and they can change or delete it in any editor.

## Considered Options

- **Change the skill after the first complaint**: rejected. One result may be chance.
- **Find complaints by itself**: rejected. It would have to read every message, and would save text that nobody approved.
- **An issue in the public repo for each complaint**: rejected. It would send out text from private work.

## Consequences

- No program checks that a note is in general words. The yes of the user is the last check.
- Only skills of Lucid get a note, because the name of another skill can give away where the user works.
- Two notes are compared by reading them, so a pattern can be missed, or seen where there is none. The user sees both notes and can correct it.
- A pattern is fixed only in a checkout of the Lucid repo, and the proof needs runs of a model. Everywhere else, the note waits.
