# How an extra Front Door is opened

A Skill Domain has one main Front Door, named with its id. `layers.yaml`, in `plugins/lucid/skills/inventory/assets/`, lists any extra ones under its `doors`.

## Confirm

All three conditions must hold. If one fails, say which, write nothing, and name what helps instead: trim the routing table, or shorten, merge or retire a skill.

- **Need**: the main Front Door's body or description is full after repeated text is trimmed, and a new skill waits for the room. A missed trigger is no Need: it means that no skill started.
- **Size**: the main Front Door and the new one each have at least 2 Internal Skills.
- **Own words**: no request in the new one's `Use when …` also fits that of another Front Door.

## Design

Show the user, and ask for agreement:

- the name: one lowercase word of at most 12 letters that a user would say for the job. It is no Skill Domain id and no other Front Door;
- a one-sentence concern, inside the concern of the Skill Domain;
- an Identity Hook of its own. Read every `Its Identity Hook is _<hook>_.` line in `GLOSSARY.md`: its core noun is in no other hook;
- the Internal Skills that move. Each one is renamed `<door>-<verb>-<object>` after its new home.

## Write

1. Add the name, the concern and a `card` under `doors` in `layers.yaml`. An extra Front Door has no Layer of its own.
2. Add its entry to `GLOSSARY.md`, as a Front Door of its Skill Domain, ending in the line with its hook.
3. Write the new Front Door in the Front Door shape of the body template, with one row for each moved skill, and move their files and the references they use.
4. In the main Front Door, replace the rows of the moved skills with one row to the new one. Its description need not name the new one's jobs.
5. Let no other skill of the Skill Domain name one of its Front Doors. An Internal Skill names another one directly, whatever its home.
6. Add the new Front Door to the table in `README.md`, and name it in `CHANGELOG.md`.
