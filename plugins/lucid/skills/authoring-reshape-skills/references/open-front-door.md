# How an extra Front Door is opened

A Skill Domain has one main Front Door, named with its id. `layers.yaml` lists any extra ones under its `doors`.

## Confirm

All four conditions must hold. If one fails, say which, write nothing, and name what helps instead: trim the routing table, or shorten, merge or retire a skill.

- **Need**: the main Front Door's body or description is full (`SIZE-006`, `FM-010`) after repeated text is trimmed, and a new skill waits for the room. Name both. A missed trigger is no Need: it means that no skill started.
- **Size**: the main Front Door and the new one each have at least 2 Internal Skills (`FD-005`).
- **Own words**: the new one's triggers collide with no other Front Door (`COLL-001`).
- **Room**: the skill listing stays within `SIZE-005`. Count the new Front Door, the renamed skills and their deprecated parents, which stay listed for one Release.

## Design

Show the user, and ask for agreement:

- the name: one lowercase word of at most 12 letters that a user would say for the job. It is no Skill Domain id, no other Front Door and no verb of `taxonomy.yaml`. A synonym that `taxonomy.yaml` bans is allowed;
- a one-sentence concern, inside the concern of the Skill Domain;
- an Identity Hook of its own. Read every `Its Identity Hook is _<hook>_.` line in `GLOSSARY.md`: its core noun is in no other hook;
- the Internal Skills that move. Each one is renamed `<door>-<verb>-<object>` after its new home, so its old folder is a parent to deprecate.

## Write

1. Add the name and the concern under `doors` in `layers.yaml`, and copy the file to `plugins/lucid/layers.yaml`. An extra Front Door has no Layer of its own.
2. Add its entry to `GLOSSARY.md`, as a Front Door of its Skill Domain, ending in the line with its hook.
3. Make the folders of the moved skills. Their capabilities stand in `taxonomy.yaml` under the Skill Domain's id.
4. Write the new Front Door in the Front Door shape of the body template, at version 0.1.0: one row for each moved skill, and each one in `metadata.requires`.
5. In the main Front Door, replace the rows of the moved skills with one row to `lucid:<door>`, and do the same in `metadata.requires`. Its description need not name the new one's jobs.
6. Let no other skill of the Skill Domain name one of its Front Doors (`FD-004`). An Internal Skill names another one directly, whatever its home.
7. Move the trigger cases of the moved skills to the new Front Door, which needs at least three, one of them a `near-miss-<case>`. Leave the main one a case that reaches the new one through its row.
8. Run `bun run harness catalog`.
9. In the lineage in `CHANGELOG.md`, name the new command, and say that a permission rule such as `Skill(lucid:<main>)` does not cover it.
