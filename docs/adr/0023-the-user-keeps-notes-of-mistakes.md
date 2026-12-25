# The user keeps notes of what the skills got wrong

Lucid set a complaint about one odd result aside, because a rule for one case is noise for all others. It also forgot the complaint, so a second one of the same kind looked like the first. `authoring-refine-skill` now offers to keep a short note in `~/.lucid/mistakes.md`: the date, the skill, what happened and what the user wanted. A second note of the same kind makes it a pattern, and only a pattern, or the user's own request, leads to a change of a skill.

[ADR 0004](0004-content-free-store-fed-by-transcript-import.md) keeps all such text out of the Store. That stays as it is. This file may hold text, for three reasons:

- **The user approved each note.** The Store is filled by a program that reads whole transcripts, and nobody looks at each row. A note is shown word for word, in general words, and is written only after a yes.
- **It stays on the computer.** No program reads the file, and nothing sends it. An Eval case that comes from a pattern uses made-up data, and no text of the file goes into the repo.
- **It is separate from the Store.** It lies outside `~/.lucid/harness/`, no importer reads it, and nothing in the Store points to it. The user can read, change and delete it in any editor.

## Considered Options

- **A table in the Store**: rejected. It would end the promise of ADR 0004 that the Store holds no text, and the user could not read or change a note without a program.
- **A hook that finds complaints by itself**: rejected. It would have to read every message, and it would save text that nobody approved.
- **An issue in the public repo for each complaint**: rejected. It would send out text from private work.
- **Change the skill after the first complaint**: rejected. One result may be chance.

## Consequences

- A skill checks that a note is in general words, and no program does. The yes of the user is the last check.
- Only skills of Lucid get a note, because the name of another skill can reveal the employer.
- Two notes are compared by reading them, so a pattern can be missed or seen where there is none. The skill shows both notes, so that the user can correct it.
- Nothing is learned from a mistake that the user does not report.
- A pattern is fixed only in a checkout of the Lucid repo, and the proof needs paid runs. Everywhere else, the note waits.
