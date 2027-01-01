# Supercharge spec: skill descriptions and bodies

> **Completed on 2026-12-21** with [#169](https://github.com/isakhauge/lucid/pull/169). This is the plan of a finished rewrite, kept as a record and not updated. The rules that hold today are in the Skill Standard, which [ADR 0031](adr/0031-lucid-is-neutral-and-has-no-harness.md) removed, and [the spec](spec.md).

This spec settles how every Lucid skill's description and body is rewritten. It is the destination of the map [Map: supercharge Lucid skill descriptions and bodies](https://github.com/isakhauge/lucid/issues/125). It leaves no decision open: the follow-on effort applies it, batch by batch, and changes no rule on the way.

It holds:

1. [The description rule](#1-the-description-rule)
2. [The Domain metaphors and sibling boundaries](#2-domain-metaphors-and-sibling-boundaries)
3. [The body template](#3-the-body-template)
4. [The Standard changes](#4-standard-changes), as rule text
5. [Other surfaces](#5-other-surfaces): Glossary, prose lint, Portable Export and the authoring Domain
6. [The pilot evidence](#6-pilot-evidence)
7. [The rollout plan](#7-rollout-plan) for the rewrite of all 63 skills

ADRs: [ADR 0016](adr/0016-front-door-descriptions-open-with-an-identity-hook.md) (the description rule) and [ADR 0017](adr/0017-every-skill-body-follows-one-template.md) (the body template, which supersedes [#104](https://github.com/isakhauge/lucid/issues/104)'s shape-by-task-type rule and its "no mass rewrite" clause).

## 1. The description rule

Source: [Grilling: decide the Front Door description rule](https://github.com/isakhauge/lucid/issues/128), confirmed by [Grilling: decide what the pilot evals settle for the spec](https://github.com/isakhauge/lucid/issues/136).

### 1.1 Front Doors (13 skills)

One line, in this order:

1. **Identity Hook, then definition.** The sentence opens with the Skill Domain's Identity Hook (section 2), written plain, without italics. The rest of the sentence defines what the Domain does and produces, in terms of art: intent, not procedure.
2. **`Use when …`.** One clause that names **every distinct branch** of the Skill Domain, compressed with terms of art. No branch is dropped, because the Front Door carries all of its Domain's triggers (ADR 0007, EVAL-002). The clause starts within the first 300 characters.
3. **`Not for …, see lucid:<sibling>.`** Optional. Only when the collision rule (spec section 8.9) flags a sibling.

Writing rules:

- Aim for 300 characters or fewer, and an average of about 240 across the 13 Front Doors (section 7.4). 1,024 stays the hard maximum (FM-005).
- One metaphor. The hook is the only image, and nothing in the sentence starts a second one.
- Hyphenated compounds pack a concept (`first-principles`, `evidence-first`).
- No fluff ("powerful", "helps"), no `I` or `you`, no angle brackets, no markdown.
- Trigger words can trip COLL-001 by themselves: `Use when asked … fail` shared "asked" and "fail" with inquiry. Reword the trigger first. The Not-for sentence is the fallback, because it pushes the description past 300 characters.

Worked example, `thinking` (prototype branch [`prototype/supercharge-pilots`](https://github.com/isakhauge/lucid/tree/prototype/supercharge-pilots)):

| | Description | Chars |
|---|---|---|
| old | Reasons things through. Use when the user asks whether an idea is good or how a plan could go wrong, or wants a problem decomposed into first principles. | 153 |
| new | Reasoning multitool that yields insight no one has to act on, by adversarial critique, pre-mortem or first-principles decomposition. Use when the user asks whether an idea is good or how a plan could go wrong, or wants a problem broken down to first principles. | 261, `Use when` at 133 |

### 1.2 Internal Skills (50 skills)

Unchanged in form: a verb-first what-clause, then `Internal to lucid:<sd>.` (FM-009). No hook and no `Use when`. A rewrite may leave the description as it is.

### 1.3 Listing budget

Every description sits in the agent's context in every session. Claude Code's listing budget is 1% of the context window, with an 8,000-character fallback, and it drops the least-used descriptions first ([Research: Claude Code skill-listing budget for longer Front Door descriptions](https://github.com/isakhauge/lucid/issues/127)). SIZE-005 rises to 6,000 characters, which fits a 200k window with overhead (about 7,800 of 8,000). On `main` the descriptions total 4,981: 2,867 for the 50 Internal Skills and 2,114 for the 13 Front Doors. That leaves 3,133 for the Front Doors, about 240 each.

## 2. Domain metaphors and sibling boundaries

Source: [Grilling: decide one metaphor per Skill Domain and the sibling boundaries](https://github.com/isakhauge/lucid/issues/130), amended by [Grilling: decide what the pilot evals settle for the spec](https://github.com/isakhauge/lucid/issues/136).

### 2.1 Family rule

Each Skill Domain has its own metaphor family, and no core noun appears in two Domains' hooks. The one exception is planning and exploring, which share a journey family and are told apart by role: planning **charts** the route and outputs decisions, and exploring **travels** ahead and outputs findings. Inquiry takes no map imagery.

The hook appears only in the Front Door's description. No body names it, and no Internal Skill names a role inside the metaphor.

### 2.2 Identity Hooks

| Domain | Layer | Identity Hook | Why |
|---|---|---|---|
| ask | 7 | Lucid concierge | Points the user to the right Front Door. It suggests and never Delegates. "Oracle" is dropped: two images. |
| dream | 6 | moonshot catalyst | Goals from modest to wildly ambitious; the user picks one, and says when it is reached. |
| exploring | 5 | basecamp-to-summit expedition | The summit is the finish line, and three rounds at most lead there. |
| inventory | 5 | read-only cataloguer | Lists and links what Lucid holds, and changes nothing. |
| authoring | 5 | skill foundry | Casts, inspects, recasts and melts down skills: the whole lifecycle. Avoids "editor", which belongs to language. |
| building | 5 | master builder | Implementation, tests, prototypes, review and architecture. |
| planning | 4 | wayfinder | Charts decision maps through the fog of war; matches its Leading Words (map, frontier). |
| thinking | 3 | reasoning multitool | First principles, critique and pre-mortem; its output is insight no one has to act on. |
| inquiry | 2 | evidence-first detective | Diagnoses bugs, interviews witnesses (concepts, questionnaires) and traces sources. |
| tracking | 2 | ticket dispatcher | Files Tickets, lists the ready ones, claims and closes them. |
| workspace | 1 | Mission archivist | Saves, resumes and clears a Mission's state. |
| handoff | 2 | relay runner | Carries one session's work to the next, and picks it up there. |
| language | 0 | lexicographer-editor | Meaning (Glossary, names) and wording (compress, simplify, explain). |
| git | 0 | version-control steward | The only holder of git commands, and the guard of the history. |

The hooks are Glossary terms through each Domain entry's `Its Identity Hook is _<hook>_.` line (GLOS-002). If LANG-005 flags "cataloguer" as a British spelling, the inventory batch uses "cataloger" and changes the Glossary entry in the same PR.

### 2.3 The source prompt's gold skills

| Gold skill | Lucid owner |
|---|---|
| `grill` | `planning-grill-plan` |
| `grill-with-docs` | no new skill: `planning-grill-plan`, then `planning-record-decision` |
| `research` | `inquiry-research-field` and `inquiry-research-question` |
| `handoff` | `handoff-pack-session` and `handoff-resume-session` ([ADR 0018](adr/0018-handoffs-have-their-own-skill-domain.md)) |
| `stupefy` | `language-explain-concept` |
| `thinking`, `dream`, `ask` | the Front Doors of the same name |
| `expedition` | `exploring` ([ADR 0029](adr/0029-one-workflow-of-four-phases-with-an-agreed-end.md)) |
| `learn` | none: out of scope, a possible future Domain |

### 2.4 Sibling boundaries

Each pair below goes into the Boundaries section of both skills, and into the Not-for sentence only when the collision rule flags the pair.

| Pair | Boundary |
|---|---|
| dream / exploring | Dream ends when the user has agreed to one goal and its finish line. Exploring starts there, and finds what is true and possible. |
| planning / thinking | Planning's output is decisions someone acts on (maps, Tickets, ADRs). Thinking's output is insight no one has to act on. Critiquing or pre-morteming a plan is thinking; settling the plan is planning. |
| inquiry / `planning-grill-plan` | Inquiry asks a person for facts and concepts they already hold. Grill-plan stress-tests a plan until its decisions are settled. "Interview me" goes to inquiry; "grill my plan" goes to planning. |
| workspace / git | Workspace owns Mission state (Workflow Files, `.lucid`). Anything that needs a git command, including committing those files and creating Mission worktrees, is Delegated to git. |
| exploring / inquiry | Inquiry answers the question it is given; exploring chooses the questions that a finish line needs. |
| exploring / planning | Exploring leaves facts and possible ways, and chooses none. Planning leaves the choices. |
| planning / tracking | Planning decides what the Tickets are; tracking files, claims and closes them. |
| `language-define-term` / `inquiry-elicit-concepts`, `inquiry-extract-concepts` | Inquiry finds the concepts; language writes the Glossary entry. |

## 3. The body template

Source: [Grilling: decide the body template that replaces shape-by-task-type](https://github.com/isakhauge/lucid/issues/129), amended by [Prototype: rewrite 2–3 pilot skills in the new shape](https://github.com/isakhauge/lucid/issues/131) and [Grilling: decide what the pilot evals settle for the spec](https://github.com/isakhauge/lucid/issues/136).

### 3.1 Sections

Exact H2 headings, in this order. A section that appears is in this order; a required one is always there.

| Section | Required | Content |
|---|---|---|
| `## North star` | yes | One sentence: success as an outcome, not an activity. It leads the body. |
| `## Terms` | no | Only words this skill uses with a local meaning, each with a short definition. Leading Words are in italics. A word that two or more skills use goes to the Glossary (GLOS-002). |
| `## Principles` | no | Declarative stances, each with its reason, for cases no step foresaw. |
| `## Moves` | yes | Opens with the `Input: …` line and its check. Shaped by `metadata.task-type` (section 3.2). |
| `## Invariants` | yes | Hard constraints, kept verbatim: file paths, tool names, output formats, schemas, naming, never/always rules, safety limits, and shared-rule pointers (the question rule, the secrets rule). When in doubt, it is an invariant. |
| `## Definition of done` | yes | Expands `metadata.deliverable` and agrees with it. Gives the output's shape, contents and quality bar, then the stop signal. |
| `## Failure modes` | no | 3–6 named failures, each with its fix. |
| `## Boundaries` | no | Each adjacent case, described by the neighbor's job, never by its name. The move is always to stop and hand back to the Front Door. |

There is no `## Identity` section, no role line and no "You are…".

### 3.2 Moves by Task Type

- `sequential`: numbered steps, each ending in "Done when …".
- `judgment`: a toolkit of named moves. Order only where it matters, as one line ("Restate first and Report last."). Per-step "Done when" lines go; their content moves to Invariants and Definition of done.
- `mixed`: the ordered part as numbered steps with "Done when …", the rest as a toolkit.

### 3.3 Front Doors

A Front Door uses a slim body: North star, Moves, Invariants, Definition of done, Boundaries. Moves holds the routing table, then the Match, Delegate and Compose steps. Its Boundaries end with "decline as in Match". SIZE-006 (under 1,000 tokens) stays.

### 3.4 Register

- Principles: declarative stances, each with its reason ("Specific beats thorough. A point that fits any idea teaches nothing about this one.").
- Moves, Invariants and Definition of done: dense imperative.
- The rest of spec section 6 stands: terse fragments only in `sequential` skills, full sentences in `judgment` skills, no emphasis words, no filler.

### 3.5 Size

- SIZE-001 (2,000 tokens, then move detail to `references/`), SIZE-002 (5,000 tokens) and SIZE-006 stay. There is no line-count rule.
- Growth guidance: about **1.5×** the old body's tokens, checked in review, not by lint. A body may go past it only when the original was too thin to steer. Optional sections are the first to trim.
- The pilots without Identity measure 1.46× (`thinking`), 2.10× (`thinking-critique-idea`) and 2.60× (`language-compress-prose`). The two larger ones are trimmed toward 1.5× in their batches.

### 3.6 Invariants during a rewrite

- The author lists every invariant of the old body before rewriting. That list is the contract.
- The invariant check script (section 7.1, P4) confirms every link, path and backticked name of the old body survives.
- `authoring-check-skill` reviews the new body against the list.
- The checklist (each old constraint and where it now lives, plus anything cut and why) goes in the batch's PR body and never ships.
- Bundled files (`references/`, `scripts/`, `assets/`) keep their paths and are not edited by the rewrite.

### 3.7 Worked examples

The prototype branch [`prototype/supercharge-pilots`](https://github.com/isakhauge/lucid/tree/prototype/supercharge-pilots) holds all three pilots and their invariant checklists ([`docs/pilots/supercharge-pilots.md`](https://github.com/isakhauge/lucid/blob/prototype/supercharge-pilots/docs/pilots/supercharge-pilots.md)). Their `## Identity` sections are gone in the template; everything else shows the shape.

**Front Door, `thinking` (judgment):**

```markdown
## North star

The user gets the one reasoning result their request calls for, from the skill that owns it, complete.

## Moves

Input: a request to reason about an idea, a plan or a problem. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| an idea whose weak points and hidden assumptions need finding | `lucid:thinking-critique-idea` | the ranked weak points, the hidden assumptions and the strongest counter-argument |
| a plan whose likely causes of failure need finding before it starts | `lucid:thinking-premortem-plan` | the ranked causes of failure, with warning signs and preventions |
| a problem that needs first principles and independent parts | `lucid:thinking-decompose-problem` | the first principles, the parts with their dependencies, and the part to start with |

1. Match the request to one row. … Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. … Done when the user has the result.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the thinking skill that does the work, and composes its result. It does no reasoning itself.

## Definition of done

The user holds the result of the thinking skill that fits the request, in the shape its row expects back, with any missing part named. Stop when the result is given or the request is declined.

## Boundaries

- Settling a plan, choosing between options or recording a decision is not thinking: its output is decisions someone acts on. Critiquing or pre-morteming a plan stays here.
- Drawing out what a person already knows is not thinking either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
```

**Internal Skill, `thinking-critique-idea` (judgment), shape only:**

```markdown
## North star

The user knows exactly where this idea breaks first, what it silently depends on, and the best case against it, each tied to the idea's own words.

## Terms

- **Generic point**: a weak point that would still hold word for word if another idea took this one's place.

## Principles

- Specific beats thorough. A point that fits any idea teaches nothing about this one.
- Quote before you cut, because a critique that cannot point at words cannot be checked.

## Moves

Input: an idea, a proposal or a design, as text or as a file. Check it first. …

Restate first and Report last. Surface before Attack, because weak points rest on unchecked assumptions.

- **Restate**: …
- **Surface**: …
- **Attack**: …
- **Steelman**: …
- **Report**: …

## Invariants

- One to five weak points are ranked, each with its quote. One sharp point is a full result, so add none to reach a number.
- Do not rewrite the idea, and do not decide for the user.

## Definition of done

One reply with four parts: … Stop when the reply holds the four parts.

## Failure modes

- **Generic critique**: points that fit any idea. Fix: run the substitution test on each one, and tie it to a fact of this idea or drop it.

## Boundaries

- A plan with steps, asked how it could fail, belongs to the pre-mortem.
- A choice between options is a decision, not a critique.

In each case, stop and hand back to the Front Door.
```

**Internal Skill, `language-compress-prose` (sequential), Moves only:**

```markdown
## Moves

Input: a text, or the path of a file that holds it. An optional target density, such as "half the length" or "terse fragments".

1. Check the input. If it asks for text that second-language readers can follow, what a term means, or a new name, say so and stop: the Front Door routes the request. Done when the input is a text to compress.
2. Read [the compression procedure](references/compression.md) and do pass 1: list the facts. … Done when the fact list exists.
…
5. Deliver. If the input was a file, rewrite that file. Otherwise reply with the compressed text. Done when the text is delivered, followed by one line with the word counts, the ratio and "facts kept: N of N".
```

## 4. Standard changes

Each change below is rule text for the Rule registry (`harness/src/lint/rules/`) or a replacement for a spec section. `harness standard build` regenerates the `standard/*.md` tables from the registry. They land in the Standard PR (section 7.1, P2), before any rewrite batch.

### 4.1 Frontmatter rules

The Linter has one severity per rule, so the three checks that [Grilling: decide the Front Door description rule](https://github.com/isakhauge/lucid/issues/128) put under FM-006 become FM-006, FM-010 and FM-011.

| Id | Severity | Change | Statement |
|---|---|---|---|
| FM-006 | error | rewritten | A Front Door's description opens with its Identity Hook and a definition of intent, then one `Use when …` clause starting within the first 300 characters that names every branch of its Skill Domain; a `Not for …, see lucid:<sibling>.` sentence may follow. |
| FM-007 | warning | revised | A description is written in the third person, with no `I` or `you`, no angle brackets and no markdown. |
| FM-009 | error | revised | An Internal Skill's description is a verb-first what-clause, then `Internal to lucid:<sd>.`, where `<sd>` is its Skill Domain; it has no `Use when …` clause. |
| FM-010 | warning | new | A Front Door's description is at most 300 characters. |
| FM-011 | warning | new | A Front Door's description does not open with a `taxonomy.yaml` verb. |
| FM-005 | error | unchanged | 1,024 characters stays the hard maximum. |

Rationales:

- **FM-006**: the agent picks a Front Door from its description alone. The hook frames what the Domain is, and the trigger must sit early, where truncated listings still show it (spec section 3.5, ADR 0016). The Linter checks the clause and its position; review checks that the hook is the Domain's and that every branch is named. Fixtures: passes a hook, then `Use when`; fails no `Use when`, `Use when` past 300, opens with `Use when`.
- **FM-007**: descriptions are injected into the agent's context; first and second person confuse who acts, and angle brackets and markdown render as noise in the listing. Fixtures: fails `you`, `I`, `<x>`, `**x**`.
- **FM-009**: verb first moves here from FM-007, because only Internal Skills keep it. Fixtures: adds fails "not verb first".
- **FM-010**: about 240 characters per Front Door keeps all descriptions under SIZE-005 (section 1.3); 300 is the warning line.
- **FM-011**: a Front Door that opens with a verb has no hook (ADR 0016).

### 4.2 Size rules

| Id | Change | Statement |
|---|---|---|
| SIZE-005 | 5,000 → **6,000** | The descriptions of all skills together are at most 6,000 characters. |
| SIZE-001, SIZE-002, SIZE-006 | unchanged | |

### 4.3 Body rules

| Id | Severity | Change | Statement |
|---|---|---|---|
| BODY-004 | warning | new | The body's H2 headings are drawn from `North star`, `Terms`, `Principles`, `Moves`, `Invariants`, `Definition of done`, `Failure modes` and `Boundaries`, in that order, and include `North star`, `Moves`, `Invariants` and `Definition of done`. |

- Rationale: one template puts intent first and keeps hard constraints in one place, so every body is read the same way (spec section 3.7, ADR 0017).
- A `scoped` skill (a Skill Brief) is exempt: its body is one line (BODY-003).
- It stays a warning while pre-template bodies exist. The PR after the last batch makes it an error once every `active` skill passes it (section 7.6).
- Fixtures: passes the four required sections; passes all eight; fails a missing `Moves`; fails `Invariants` before `Moves`; fails `## Identity`; fails `## Concepts` (an unknown heading).

### 4.4 Language

`standard/language.md` and spec section 6, Register row, gain: "By section: Principles are declarative stances, each with its reason; Moves, Invariants and Definition of done are dense imperative. No body uses the second person to cast the model ("You are…")." LANG-004 is unchanged (section 5.2).

### 4.5 Spec section 3.5 `description`, replacement text

> Every description is one line, in the third person. Its form depends on the kind of skill:
>
> - **Front Door** (FM-006, FM-010, FM-011, [ADR 0016](adr/0016-front-door-descriptions-open-with-an-identity-hook.md)):
>   1. The Skill Domain's Identity Hook, then a definition of intent in terms of art.
>   2. `Use when …`, within the first 300 characters, naming every branch of the Skill Domain.
>   3. `Not for …, see lucid:<sibling>.`, only when the collision rule (section 8.9) flags a sibling.
>
>   About 240 characters on average, and a warning above 300.
> - **Internal Skill** (FM-009): a verb-first what-clause, then `Internal to lucid:<sd>.`, where `<sd>` is its Skill Domain. It has no `Use when …` clause and claims no trigger: its Front Door carries them.
>
> Limits: at most 1,024 characters for one description, and at most 6,000 characters for all descriptions together (section 4). The Linter checks shape, person, length, emphasis words and disambiguation. Review checks the hook. Evals judge the wording.

Section 4's description total and ADR 0013's Consequences line about 5,000 characters are read against 6,000 from this change on; ADR 0013 is not edited.

### 4.6 Spec section 3.7 Body, replacement text

> - Every body follows one template ([ADR 0017](adr/0017-every-skill-body-follows-one-template.md), BODY-004): `## North star`, `## Terms`, `## Principles`, `## Moves`, `## Invariants`, `## Definition of done`, `## Failure modes`, `## Boundaries`, in that order. North star, Moves, Invariants and Definition of done are required.
> - A Front Door uses North star, Moves (the routing table, then Match, Delegate and Compose), Invariants, Definition of done and Boundaries.
> - Moves opens with the `Input: …` line and its check, and follows `metadata.task-type`: `sequential` uses numbered steps, each ending in "Done when …"; `judgment` uses a toolkit, with order only where it matters; `mixed` numbers the ordered part.
> - Definition of done expands `metadata.deliverable` and ends with the stop signal.
> - Invariants keep hard constraints verbatim.
> - Boundaries describe a neighbor by its job and never name it; the move is to stop and hand back to the Front Door.
> - Do not open with an H1 that restates the name.
> - Group reference material by concept.
> - Use relative forward-slash links, one level deep, and say whether to read or to run the target.
> - Claude Code variables (`${CLAUDE_SKILL_DIR}`, …) are allowed only in the source. The export rewrites them.

### 4.7 Spec section 12.3, authoring behavior

Amended as section 5.4 says.

### 4.8 Rules that do not change

FM-005, FM-008, SIZE-001, SIZE-002, SIZE-006, LANG-004, GLOS-002, COLL-001, COLL-002, DL-002, DL-003, REQ-003 and every PORT rule.

## 5. Other surfaces

### 5.1 Glossary

- **Identity Hook**, **Terms** and the revised **Task Type** are on `main` (PR #134).
- The Domain entries' `Its Identity Hook is _<hook>_.` lines are not on `main`. PR #135 merged into the branch `docs/glossary-identity-hook` after that branch had merged, so commit `ea7c18a` is stranded there. It lands on `main` first (section 7.1, P1).
- No other Glossary change. Skill-local Terms stay in their skill; GLOS-002 moves a word to the Glossary once two skills use it, and the batch that adds the second use adds the entry.

### 5.2 Prose lint

LANG-004 is unchanged. It keeps measuring the whole body against the Plugin median. During the rollout, new-shape and old bodies mix, and a rewritten skill may warn. Those warnings are accepted and listed in the batch's PR body: the Verdict gate decides the merge, not LANG-004.

### 5.3 Portable Export

No change. The export writes each folded Internal Skill as `references/<skill>.md` under a `# <skill>` heading (`harness/src/export/portable.ts`), so the template's H2 sections nest under it. The Front Door's description, with its hook, stays in the exported `SKILL.md`, and the six open-standard keys keep `description`. Boundaries name no skill, so the export rewrites no Boundaries text. The export's CI lint (`harness export --repo-bound`) covers each batch.

### 5.4 The authoring Domain

The authoring Domain encodes the Standard, so it learns the template first, in batch 1, rewritten by hand from this spec. From batch 2 on, every rewrite is drafted with `authoring-draft-skill` or `authoring-refine-skill` and reviewed with `authoring-check-skill`.

| Skill | What it learns |
|---|---|
| `authoring` | Its own rewrite only. |
| `authoring-draft-skill` | Writes the body in the template from the Skill Brief, with Moves shaped by Task Type and Definition of done from `metadata.deliverable`. For a Front Door, writes the description by FM-006 with the hook from the Domain's Glossary entry. |
| `authoring-check-skill` | Review adds: the hook is the Domain's; `Use when` names every branch; Definition of done agrees with `metadata.deliverable`; each Principle has its reason; Boundaries name no skill and hand back; no "You are…"; for a rewrite, every invariant of the old body is present and growth is about 1.5× or the old body was too thin. |
| `authoring-refine-skill` | Keeps the template on every edit. A pre-template body is rewritten whole, invariants extracted first (section 3.6). |
| `authoring-scope-skill` | The Skill Brief form is unchanged (`shared/references/skill-brief.md`). A new Skill Domain's Glossary entry gets its `Its Identity Hook is _<hook>_.` line, following the family rule (section 2.1). |
| `authoring-reshape-skills` | Each new skill of a split or merge uses the template, and the halves of a split get a Boundaries pair. |
| `authoring-retire-skill` | Its own rewrite only. |

Quality cases that grade the #104 shape, such as `authoring-draft-skill/evals/quality/judgment-shape`, get graders for the template in the same batch. Spec section 12.3's draft and check bullets gain the two rows above.

## 6. Pilot evidence

Source: [Task: paired eval of the pilots against their current versions](https://github.com/isakhauge/lucid/issues/132). Logs, results, scripts and analysis: branch [`research/supercharge-pilot-evals`](https://github.com/isakhauge/lucid/tree/research/supercharge-pilot-evals) (never merged). Research behind the design: [Research: evidence for identity framing, terms of art and principle-first skill bodies](https://github.com/isakhauge/lucid/issues/126).

Setup: three arms on the same 23 trigger and 8 quality cases, K=3, Opus 5.5 judge. **current** is the merge base `02e296b`; **pilot** is the prototype branch; **noid** is the pilot without its `## Identity` sections. Routing ran on Haiku 5.5 only (decision [#102](https://github.com/isakhauge/lucid/issues/102)); quality ran on Haiku 5.5 and Sonnet 5.5. The difference is the mean of per-case paired differences, with a 95% bootstrap interval resampled by case.

| Comparison | Model | Kind | Difference | 95% interval |
|---|---|---|---|---|
| pilot − current | Haiku | trigger (21 cases) | +0.021 | +0.000, +0.048 |
| pilot − current | Haiku | quality (8) | +0.042 | −0.042, +0.146 |
| pilot − current | Sonnet | quality (8) | −0.083 | −0.208, +0.000 |
| pilot − noid | Haiku | quality (8) | −0.021 | −0.063, +0.000 |
| pilot − noid | Sonnet | quality (8) | −0.063 | −0.146, +0.000 |

By pilot:

- `thinking`: routing +0.022 over 20 cases; quality +0.167 on Haiku (`two-rows`), level on Sonnet.
- `thinking-critique-idea`: quality +0.056 on Haiku (`steelman`), level on Sonnet.
- `language-compress-prose`: quality −0.056 on Haiku and −0.222 on Sonnet (`all-facts` and `claim-strength` each 1.00 → 0.67, on split judge votes). Without Identity it scored 0.944 on Sonnet, against 0.778 with it.

What it settles:

| Finding | Decision |
|---|---|
| Removing Identity never lowered a score. | `## Identity` dropped (ADR 0017). |
| Routing rose slightly with the hook, and never fell. | Front Door hook kept (ADR 0016). |
| Every quality interval reaches zero; 2–3 cases per skill. | Evidence floor (section 7.3) and a per-skill gate. |
| `language-compress-prose` fell, and its transcripts are lost. | Batch 0 re-runs it, trimmed, with transcripts kept. |
| Graders check output shape, and the template changes shape. | Task and Format tags; differences count Task Graders only. |

Caveats: both trigger runs stopped at their caps (21 of 23 cases ran; the comparison uses the shared cases). Graders had no Task or Format tag. K stayed at 3. Spent: $11.50 of the map's $20.

## 7. Rollout plan

The follow-on effort rewrites all 63 skills to this spec. Its tickets are sliced from this section.

### 7.1 Prerequisites, in order

Each is its own PR. Free checks first on every one: `bun run harness lint` (0 errors), `bun run test`, `bun run check`.

- **P1, Glossary hooks.** Land commit `ea7c18a` (Domain entries' Identity Hook lines) on `main`.
- **P2, Standard.** The rule and spec changes of section 4: FM-006, FM-007, FM-009, FM-010, FM-011, SIZE-005 at 6,000, BODY-004, the register line, spec sections 3.5, 3.7, 4, 6 and 12.3, with fixtures, then `harness standard build`. CHANGELOG `## Unreleased` gets the Standard part. Lint shows BODY-004 warnings on every pre-template body; that is expected.
- **P3, Eval Runner.** Every grader carries a `Task` or `Format` tag. Differences and Verdicts count Task Graders only; Format Graders gate the skill arm only. Transcripts are kept in `dist/evals/<timestamp>/` and never deleted with the temp dirs. The K=5 step-up of decision #102 is built.
- **P4, invariant check script.** A one-off script that lists every link, path and backticked name of a skill's old body and reports any missing from the new one. It lives on the branch `tools/supercharge-invariants`, which is pushed and never merged. Its output goes in each batch's PR body.

### 7.2 Batches

One batch is one PR. After batch 0 and authoring, each batch is one Skill Domain (its Front Door and its Internal Skills) with one Verdict run, from the lowest Layer up, so each Domain is rewritten after the Domains it Delegates to. `ask` goes last because it lists every Front Door.

| Batch | Skills | Count | Note |
|---|---|---|---|
| 0 | `language-compress-prose` | 1 | Trim toward 1.5×, re-run with transcripts kept. Needs P2–P4. |
| 1 | authoring | 7 | By hand from this spec (section 5.4). |
| 2 | language (rest) | 5 | |
| 3 | git | 7 | |
| 4 | workspace | 5 | |
| 5 | tracking | 4 | |
| 6 | inquiry | 8 | |
| 7 | thinking | 4 | Starts from the pilots, Identity removed; `thinking-critique-idea` trimmed toward 1.5×. |
| 8 | planning | 7 | |
| 9 | building | 7 | |
| 10 | inventory | 2 | Settles "cataloguer" against LANG-005 (section 2.2). |
| 11 | expedition | 2 | |
| 12 | dream | 2 | |
| 13 | ask | 2 | Its routing data lists every Front Door's new description. |

### 7.3 Per-batch procedure

1. **Branch** `rewrite/<sd>` (batch 0: `rewrite/language-compress-prose`), through `lucid:git`.
2. **Extract invariants** for each skill, before any rewrite (section 3.6).
3. **Draft** the bodies, and the Front Door's description, with the Domain's hook and its boundary pairs from section 2.
4. **Propose** to the user: a description table (`skill | old | new | chars | notes`) and each body with its invariant checklist and anything cut, with the reason. Edit no file until the user approves; apply only what they approve, plus the changes they ask for.
5. **Free checks**: lint with 0 errors and no BODY-004 warning on the batch's skills; `bun run test`; `bun run check`; the invariant script with nothing missing; the description total at most 6,000 (SIZE-005); COLL-001 clean, rewording before any Not-for; `harness catalog` when the Front Door's description changed, which regenerates `ask-suggest-skills/references/front-doors.md`.
6. **Evidence floor** (the batch's eval counts only when all hold): each rewritten skill has at least 5 quality cases, every grader is tagged Task or Format, transcripts are kept, and K=5 is available. Add and tag cases in the batch as needed. The Front Door keeps its trigger cases (EVAL-002), and each Internal Skill its `direct-request` case (EVAL-003).
7. **Paid eval**, after the free checks pass: run `harness eval <skills> --estimate`, then state the run count, the cost per run, the worst-case total and the cap, and get the user's approval. Run the new version and the current version on Haiku 5.5 and Sonnet 5.5 (quality) and Haiku 5.5 (routing). Keep every log, reruns included.
8. **Gate**, per skill: a rewrite merges when its Verdict (decision #102, spec section 8.8) is "no regression" or "inconclusive". A confirmed regression keeps the skill's current body in this batch; it is listed in the PR body, and a refine Ticket is filed for it. Inconclusive drops are listed in the PR body too.
9. **PR body**: the description table, the invariant checklists, the Verdicts with their intervals, the LANG-004 warnings, the cost, and the version bumps. A human merges.

### 7.4 Budget

- The cap is **$15 per batch**, the Release cap of spec section 8.6 (`harness eval … --budget release`). Worst case for all 14 batches: $210.
- A batch whose estimate passes $15 splits its skills into two runs, each approved on its own.
- The description ledger: each batch's PR states the running description total. A batch that would pass 6,000 trims its own Front Door first, then its Internal Skills' what-clauses.

### 7.5 Versions and changelog

- A body rewrite that keeps the deliverable, name, invocation mode, required inputs and Output Register is a **PATCH** (spec section 13.1). Commit type `refactor(<skill>): …`.
- A Front Door whose `Use when` now names a branch its old description missed has wider triggers: **MINOR**, commit type `feat(<skill>): …`. The Harness sets this minimum from the commit type; a human may raise it, never lower it.
- `harness release` writes the bumps and the `CHANGELOG.md` section from the commits. The Standard part of the first Release after P2 lists the section 4 changes.
- Releases are not tied to batches. A Release cut mid-rollout ships the batches merged so far, each already past its gate.

### 7.6 Done

The follow-on effort is done when every batch has merged, and every skill either follows the template or holds a confirmed regression with an open refine Ticket. Then one PR makes BODY-004 an error, if every `active` skill passes it. If one does not, BODY-004 stays a warning until its refine Ticket closes.

## 8. Open decisions

None. The map's fog is resolved here:

| Fog | Where settled |
|---|---|
| Portable Export | Section 5.3: no change. |
| Prose lint and skill-local Terms | Sections 5.1 and 5.2: Terms stay local until GLOS-002; LANG-004 unchanged. |
| The authoring Domain | Section 5.4: batch 1, by hand, then it drafts and checks the rest. |
| Rollout plan | Section 7. |
