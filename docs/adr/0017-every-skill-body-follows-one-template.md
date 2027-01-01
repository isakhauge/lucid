# Every skill body follows one template

Partly superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md): an Internal Skill is a reference file, and no Linter or Eval checks this rule.

The body used to have no template, only a shape set by `metadata.task-type`, and a skill changed shape only at its next rewrite ([#104](https://github.com/isakhauge/lucid/issues/104)). Every body now uses up to eight sections with exact H2 headings, in this order: `## North star`, `## Terms`, `## Principles`, `## Moves`, `## Invariants`, `## Definition of done`, `## Failure modes`, `## Boundaries`. North star, Moves, Invariants and Definition of done are required. A Front Door uses a slim body: North star, Moves, Invariants, Definition of done and Boundaries. `metadata.task-type` now shapes only the Moves section. All 63 skills are rewritten to the template, so the "no mass rewrite" clause of #104 is superseded. A new warning, BODY-004, checks the sections. Intent and principles come first because principles with their reasons generalize to cases no step foresaw, while hard constraints stay verbatim in Invariants ([Research: evidence for identity framing, terms of art and principle-first skill bodies](https://github.com/isakhauge/lucid/issues/126)).

## Considered Options

- **An `## Identity` section first, in the second person ("You are…"), naming the Domain's metaphor and its lineage**: rejected after the paired eval. Removing it never lowered a score, and on Sonnet 5.5 `language-compress-prose` scored 0.944 without it and 0.778 with it ([Task: paired eval of the pilots against their current versions](https://github.com/isakhauge/lucid/issues/132)).
- **Keep shape by Task Type, with no template**: rejected. Bodies stay thin procedure, and nothing says where intent, constraints or the stop signal go.
- **Rewrite at each skill's next change, not all at once**: rejected. The Plugin would hold two body shapes for a long time, and LANG-004's median would mix them.
- **A line-count rule**: rejected. SIZE-001 and SIZE-002 already cap tokens, and line counts punish tables.

## Consequences

- Spec section 3.7 is rewritten, and `standard/language.md` sets the register by section: Principles are declarative stances, each with its reason, and Moves, Invariants and Definition of done are dense imperative. No body uses "You are…".
- BODY-004 stayed a warning until every active skill passed it. It is an error from 0.8.0.
- Bodies grow. The guidance is about 1.5× the old body's tokens, checked in review, because the old bodies were thin. SIZE-001, SIZE-002 and SIZE-006 are unchanged.
- A rewrite merges only when its Verdict against the current version is not a confirmed regression. A skill that regresses keeps its current body.
- Boundaries describe a neighbor by its job and never name it, because a `lucid:` name breaks DL-002, DL-003 or REQ-003. The move is always to stop and hand back to the Front Door.
- Source: [Grilling: decide the body template that replaces shape-by-task-type](https://github.com/isakhauge/lucid/issues/129), [Prototype: rewrite 2–3 pilot skills in the new shape](https://github.com/isakhauge/lucid/issues/131), [Grilling: decide what the pilot evals settle for the spec](https://github.com/isakhauge/lucid/issues/136).
