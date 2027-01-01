# Front Door descriptions open with an Identity Hook

Partly superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md): an Internal Skill is a reference file, and no Linter or Eval checks this rule.

Partly superseded by [ADR 0020](0020-a-skill-domain-can-have-several-front-doors.md): each Front Door has an Identity Hook of its own, not each Skill Domain.

A Front Door's description used to be a verb-first what-clause, then `Use when …` (FM-006, FM-007). It now opens with its Skill Domain's **Identity Hook**, the Domain's metaphor written as a compound noun (`reasoning multitool`, `wayfinder`), then a definition of intent in terms of art, then one `Use when …` clause that names every branch of the Skill Domain. A `Not for …, see lucid:<sibling>.` sentence follows only when the collision rule flags a sibling. The hook frames the job before the trigger and makes sibling Front Doors easier to tell apart. In the paired pilot eval, routing on Haiku 5.5 rose by +0.021 (95% interval +0.000 to +0.048) over 21 trigger cases ([Task: paired eval of the pilots against their current versions](https://github.com/isakhauge/lucid/issues/132)). Internal Skills keep their verb-first description and `Internal to lucid:<sd>.` (FM-009), because they claim no trigger (ADR 0007).

## Considered Options

- **Keep verb first**: rejected. A verb such as "Reasons things through" says what happens, not what the skill is, and gives the model no frame for the job.
- **A hook on every skill, Internal Skills included**: rejected. It would add about 50 descriptions' worth of hooks to a shared listing budget, and Internal Skills are reached through their Front Door, not from the listing.
- **Drop the hook after the eval**: rejected. The trigger gain was small, but it never went below zero, and the body's Identity section, not the description hook, was what showed no gain ([ADR 0017](0017-every-skill-body-follows-one-template.md)).
- **Mixed metaphors, as some prompts use them (oracle and concierge)**: rejected. One metaphor per Skill Domain, and no core noun in two Domains' hooks, except planning and expedition, which share a journey family.

## Consequences

- FM-006 is rewritten, FM-007 drops "verb first", FM-009 takes it over, and two warnings are added: FM-010 (a Front Door description over 300 characters) and FM-011 (a Front Door that opens with a `taxonomy.yaml` verb).
- SIZE-005 rises from 5,000 to 6,000 characters. With Internal Skills at 2,867 characters, the 13 Front Doors share 3,133, about 240 each.
- The Linter cannot see whether a hook is the Domain's. Review checks it (`authoring-check-skill`), against the Glossary's Domain entries.
- A hook appears only in Front Door descriptions. No body names it.
- Source: [Grilling: decide the Front Door description rule](https://github.com/isakhauge/lucid/issues/128), [Grilling: decide what the pilot evals settle for the spec](https://github.com/isakhauge/lucid/issues/136).
