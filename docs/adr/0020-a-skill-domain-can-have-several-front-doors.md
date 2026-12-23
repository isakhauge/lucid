# A Skill Domain can have several Front Doors

[ADR 0007](0007-front-doors-delegate-to-internal-skills.md) gives each Skill Domain one Front Door. That ties two decisions together that have different reasons. Which skills belong together is settled by their concern and by the Layer their links allow. How many commands a user gets is settled by how much one routing table can hold and by the words that users say. A Front Door that is full can now only grow by splitting its Skill Domain, even when its skills do one job, and two Skill Domains that do one job cannot merge without the loss of a command.

So a Skill Domain now has one main Front Door, named with its id, and may have extra ones. `layers.yaml` lists the extra ones under `doors`, each with its concern. An extra Front Door has no Layer of its own: the Layer belongs to the Skill Domain. The main Front Door Delegates to each extra one, with one row for each, and no other skill of the Skill Domain names any of its Front Doors. Each Internal Skill has one home, the Front Door that its name starts with, and only that one has a row for it.

An extra Front Door is named with one free word that a user would say for the job, such as `/lucid:review`. It does not carry the name of its Skill Domain. Users pick commands and never see Skill Domains, so the command need not tell which one it belongs to. One word is still a Front Door, and a name with hyphens is still an Internal Skill.

A full routing table is trimmed first, and then gets an Internal Skill as before. An extra Front Door opens only when that is not enough: the main one is full after trimming, and a new skill waits for the room. Spec section 5.1 has the conditions.

The first use is a merge. `handoff` becomes an extra Front Door of `workspace`, at Layer 1. Both do one job: work is saved, and picked up later. Packing a session was a skill of `workspace` until 2026-12-22, and [ADR 0018](0018-handoffs-have-their-own-skill-domain.md) moved it out because the owner wants one command named `handoff` for both sides. An extra Front Door gives that command without a Skill Domain of its own. Both commands stay and no skill is renamed. `/lucid:workspace` now takes a request for a handoff, which it used to decline, and a handoff that names a Mission is resumed through `workspace-resume-work` directly, with one Front Door less to load.

This supersedes the rule of one Front Door per Skill Domain in [ADR 0007](0007-front-doors-delegate-to-internal-skills.md), and the rule of one Identity Hook per Skill Domain in [ADR 0016](0016-front-door-descriptions-open-with-an-identity-hook.md): each Front Door now has its own. It also supersedes the place of `handoff` in ADR 0018, but not its command, its files or its behavior. The rest of all three stands. So do [ADR 0002](0002-domain-is-the-export-unit.md), as a Skill Domain is still one Portable Export, and [ADR 0008](0008-domain-layering.md).

## Considered Options

- **Keep one Front Door per Skill Domain**: rejected. It forces a new Skill Domain, with a Layer of its own, whenever a routing table is full.
- **Name an extra Front Door after its Skill Domain, such as `building-review`**: rejected. The Skill Domain shows in the name, but the commands get long, a Skill Domain that merges into another loses its command, and its Internal Skills are renamed.
- **A free word only for a Front Door that comes from a merge**: rejected. Authors would have two naming rules to learn.
- **Open an extra Front Door when requests miss their skill**: rejected. A missed trigger means that no skill started. It does not show that a Front Door is too wide.
- **Raise the size limit of a Front Door's body**: rejected. Every request pays for the whole table, and the limit keeps procedure out of it.
- **Leave `handoff` a Skill Domain of its own**: rejected. Users would notice no difference in which command they pick, but two Skill Domains would go on doing one job, and `/lucid:workspace` would go on declining requests for handoffs.
- **One command for both**: rejected. The owner wants `/lucid:handoff`, and no test shows that the agent confuses the two.

## Consequences

- The Skill Domain of a skill no longer shows in its name. The Layer Registry, the skill map and the Linter's messages tell it.
- Good words can run out, and two Skill Domains can want the same one. The Linter refuses a word that is taken.
- A request that enters by the main Front Door and belongs to an extra one loads two routing tables. Whether the agent takes that extra step as reliably is not proven.
- An Internal Skill that moves to an extra Front Door is renamed after it. Users do not see those names. A permission rule such as `Skill(lucid:building)` does not cover a new command, so the changelog names it.
- The Linter checks that each Front Door has at least 2 Internal Skills, that its triggers collide with no other, and that the skill listing has room. Only review can check that an extra one is needed.
