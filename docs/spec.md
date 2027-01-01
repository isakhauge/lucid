# Plugin spec

This is the buildable spec for the `lucid` Plugin. It covers the Skill Standard, the Harness, the Store, the Improvement Loop, the Skill Suggestion pipeline, the Authoring Skills and the skill lifecycle.

It puts the resolved decision tickets from the map [Map: gold-standard skill set: standard, harness, improvement loop](https://github.com/isakhauge/lucid/issues/1) into one document. Each section links its source ticket. When this document and a ticket disagree, the ticket wins; correct this document to match it. Terms are used as [GLOSSARY.md](../GLOSSARY.md) defines them. Decisions that are hard to reverse have ADRs in [docs/adr/](adr/).

The Plugin and its Harness are built. This document describes how they work, and a change to them updates it in the same pull request. Section 15 keeps the order in which they were built, as a record.

## Contents

1. [Principles](#1-principles)
2. [Repository layout](#2-repository-layout)
3. [Skill anatomy](#3-skill-anatomy)
4. [Size, atomicity and reuse](#4-size-atomicity-and-reuse)
5. [Skill Domains, Layers, Taxonomy and naming](#5-skill-domains-layers-taxonomy-and-naming)
6. [Language and style](#6-language-and-style)
7. [The Skill Standard document](#7-the-skill-standard-document)
8. [Harness](#8-harness)
9. [Store](#9-store)
10. [Improvement Loop](#10-improvement-loop)
11. [Skill Suggestion pipeline](#11-skill-suggestion-pipeline)
12. [The authoring Skill Domain](#12-the-authoring-skill-domain)
13. [Lifecycle: versions, releases, retirement](#13-lifecycle-versions-releases-retirement)
14. [Migration, imports and privacy](#14-migration-imports-and-privacy)
15. [Bootstrap order](#15-bootstrap-order)
16. [Open details for the build](#16-open-details-for-the-build)
17. [Sources](#17-sources)

## 1. Principles

- **Portable core, Claude Code source.** Skills are valid Agent Skills (open standard). Source skills may use an allowlisted set of Claude Code keys, and the Harness generates a Portable Export for other surfaces.
- **One verb, one deliverable.** Every skill does one job and belongs to exactly one Skill Domain.
- **Users see only Front Doors.** Each Skill Domain has a main one, and may have extra ones ([ADR 0020](adr/0020-a-skill-domain-can-have-several-front-doors.md)). A Front Door Delegates the work to the Internal Skills of its own Skill Domain, or to Front Doors of lower Layers ([ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md)).
- **Dependencies point downward.** Every Skill Domain has a Layer, and a skill names only its own Skill Domain and Front Doors of lower Layers ([ADR 0008](adr/0008-domain-layering.md)).
- **Rules are code.** Every rule in the Skill Standard has an id, a severity and fixtures in a code registry. The Standard's rule tables are generated from that registry.
- **Measure, then change.** Evals come before a skill's body. Every change is measured against a per-skill Baseline.
- **A human always merges.** The Improvement Loop and the Skill Suggestion pipeline propose changes; they never merge them.
- **Private data stays private.** The repo is public. The Store is per-user and content-free, and only day-level aggregates for the Plugin's own skills may leave it.
- **One source of truth.** Terms live in the Glossary, Skill Domains and their Layers live in `layers.yaml`, capabilities and verbs live in `taxonomy.yaml`, and decisions live in ADRs and tickets. Other files link to them and never restate them.

## 2. Repository layout

```text
.claude-plugin/
  marketplace.json       marketplace manifest; source ./plugins/lucid
plugins/lucid/
  .claude-plugin/
    plugin.json          plugin manifest (version written by `harness release`)
  skills/<name>/         one folder per skill, flat (section 3)
  hooks/                 the Mission pane: hooks.json, register.tsx, mission.ts and its test (section 5.8)
  layers.yaml            the copy of the Layer Registry that `inventory-map-skills` reads
  tsconfig.json          for the type check of hooks/
.mcp.json                dev-only project MCP config that starts the Harness
package.json, bun.lock   Bun workspace root (`bun run harness`, `bun test harness plugins`)
GLOSSARY.md              terms and _Avoid_ aliases (Linter source)
layers.yaml              the Layer Registry: Skill Domains, Layers, concerns, extra Front Doors (copied to plugins/lucid/)
taxonomy.yaml            the Taxonomy: capabilities and the closed verb list
CHANGELOG.md             one section per Release
README.md                what Lucid is, how to install and use it
CONTRIBUTING.md          how to make a change, from setup to pull request
standard/                the Skill Standard (section 7)
shared/                  Shared Files, vendored into skills by the Harness
harness/                 Bun package: core library, CLI, MCP stdio server, config.json
docs/adr/                ADRs
docs/spec.md             this document
docs/guide.md            the details behind the README: update, uninstall, npm, prototypes, Missions
dist/portable/<sd>/      Portable Export output (gitignored)
dist/npm/                the npm package, made by `bun run npm:build` (gitignored)
```

The plugin ships its skills, the copy of the Layer Registry and the Mission pane (section 5.8), and nothing else: the plugin root is `plugins/lucid/`, so the repo-root `.mcp.json`, the Harness and the docs stay out of every install ([ADR 0006](adr/0006-plugin-lives-in-a-subfolder.md)). The Harness is repo-only ([ADR 0003](adr/0003-repo-only-harness-wrapping-plugin-eval.md)). `.claude/`, `node_modules/` and `dist/` are gitignored.

In the rest of this document, `skills/<name>/` is short for `plugins/lucid/skills/<name>/`.

## 3. Skill anatomy

Source: [Decide skill anatomy and frontmatter rules](https://github.com/isakhauge/lucid/issues/9), [ADR 0001](adr/0001-source-skills-with-portable-export.md), [ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md).

### 3.1 Profiles

- Source `SKILL.md` files are checked against the `claude-code` Profile.
- The Harness generates a Portable Export stripped to the six open-standard keys (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`) and checks it against the `portable` Profile.
- CI runs both Profiles.

### 3.2 Frontmatter keys (`claude-code` Profile)

| Group | Allowed keys |
|---|---|
| Open standard | `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools` |
| Invocation | `disable-model-invocation`, `user-invocable`, `argument-hint`, `arguments` |
| Execution | `context`, `agent`, `background`, `model`, `effort` |
| Tool limits | `disallowed-tools` |
| Activation | `paths` |

Banned: `when_to_use` (it repeats the description and spends the listing budget), `hooks`, `shell`. Any key outside the table is a Linter error.

### 3.3 `metadata` keys (closed set)

All Plugin data lives in `metadata`, as a closed key set. An unknown key is a Linter error. There is no `domain` key: the first word of a skill's name is its Front Door, and `layers.yaml` says which Skill Domain that belongs to (section 5.2). Every value is a string, because the open standard defines `metadata` as a map from strings to strings.

| Key | Required | Value | Source |
|---|---|---|---|
| `task-type` | yes | `sequential` \| `mixed` \| `judgment` | [#12](https://github.com/isakhauge/lucid/issues/12) |
| `deliverable` | yes | one line naming the skill's one deliverable | [#17](https://github.com/isakhauge/lucid/issues/17) |
| `version` | yes | SemVer | [#20](https://github.com/isakhauge/lucid/issues/20) |
| `status` | yes | `scoped` \| `migrating` \| `active` \| `deprecated` | [#20](https://github.com/isakhauge/lucid/issues/20), [#23](https://github.com/isakhauge/lucid/issues/23) |
| `successor` | when `deprecated` | a skill name, or `none` | [#20](https://github.com/isakhauge/lucid/issues/20) |
| `requires` | when the body References another skill | space-separated Qualified Names (`lucid:<name>`) | [#10](https://github.com/isakhauge/lucid/issues/10) |
| `purpose` | no, until every Internal Skill is classified (section 10.5) | `capability` \| `preference` | [#105](https://github.com/isakhauge/lucid/issues/105) |

### 3.4 `name`

- The strictest intersection of the three Anthropic sources: 1–64 characters, `^[a-z0-9]+(-[a-z0-9]+)*$`, no `claude` or `anthropic` substring, no `<` or `>`.
- It equals the folder name.
- It follows the naming grammar in section 5.2.

### 3.5 `description`

Every description is one line, in the third person. Its form depends on the kind of skill:

- **Front Door** (FM-006, FM-010, FM-011, [ADR 0016](adr/0016-front-door-descriptions-open-with-an-identity-hook.md)):
  1. Its own Identity Hook, then a definition of intent in terms of art.
  2. `Use when …`, within the first 300 characters, naming every branch of its own routing table. The main Front Door need not name the jobs of an extra one.
  3. `Not for …, see lucid:<sibling>.`, only when the collision rule (section 8.9) flags a sibling.

  About 240 characters on average, and a warning above 300.
- **Internal Skill** (FM-009): a verb-first what-clause, then `Internal to lucid:<door>.`, where `<door>` is its home Front Door. It has no `Use when …` clause and claims no trigger: its Front Door carries them.

Limits: at most 1,024 characters for one description, and at most 8,000 characters for the skill listing of all skills together (section 4). The Linter checks shape, person, length, emphasis words and disambiguation. Review checks the hook. Evals judge the wording.

### 3.6 Folder layout (closed)

```text
skills/<name>/
  SKILL.md
  references/
  scripts/
  assets/
  evals/
    trigger/
    quality/
    baseline.json
```

Anything else in the folder fails the Linter.

### 3.7 Body

- Every body follows one template ([ADR 0017](adr/0017-every-skill-body-follows-one-template.md), BODY-004): `## North star`, `## Terms`, `## Principles`, `## Moves`, `## Invariants`, `## Definition of done`, `## Failure modes`, `## Boundaries`, in that order. North star, Moves, Invariants and Definition of done are required.
- A Front Door uses North star, Moves (the routing table, then Match, Delegate and Compose), Invariants, Definition of done and Boundaries.
- Moves opens with the `Input: …` line and its check, and follows `metadata.task-type`: `sequential` uses numbered steps, each ending in "Done when …"; `judgment` uses a toolkit, with order only where it matters; `mixed` numbers the ordered part.
- Definition of done expands `metadata.deliverable` and ends with the stop signal.
- Invariants keep hard constraints verbatim.
- Boundaries describe a neighbor by its job and never name it; the move is to stop and hand back to the Front Door.
- Do not open with an H1 that restates the name.
- Group reference material by concept.
- Use relative forward-slash links, one level deep, and say whether to read or to run the target.
- Claude Code variables (`${CLAUDE_SKILL_DIR}`, …) are allowed only in the source. The export rewrites them.

### 3.8 Scripts

Scripts are Bun TypeScript: every file in `scripts/` ends in `.ts`, or `.tsx` for JSX. No sandbox surface confirms Bun ([Research: script runtimes available in skill sandboxes](https://github.com/isakhauge/lucid/issues/16)), so a skill with scripts is marked non-portable in its export until a sandbox runtime is verified.

### 3.9 Invocation

Every skill is either a Front Door or an Internal Skill ([ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md)):

- A **Front Door** can be started by a user (`/lucid:<door>`) and by the agent. It sets none of `disable-model-invocation: true`, `user-invocable: false` or `context: fork` (FD-002).
- An **Internal Skill** sets `user-invocable: false` and never `disable-model-invocation: true`, because that setting blocks the Skill tool and with it Delegation (INT-001).

Isolation is soft. `user-invocable: false` only hides a skill from the slash-command menu, so the agent still sees its description and can load it unasked. The Internal Skill description form lowers that risk, and the `direct-request` Eval of each Internal Skill measures it (EVAL-003).

## 4. Size, atomicity and reuse

Source: [Decide size, atomicity and reuse rules](https://github.com/isakhauge/lucid/issues/10), [ADR 0002](adr/0002-domain-is-the-export-unit.md).

| Rule | Limit |
|---|---|
| Body | over 2,500 tokens: warning (asks for disclosure); over 5,000 tokens: error |
| Reference file | over 100 lines: needs a table of contents in its first 30 lines (error); over 10,000 tokens: warning |
| Skill listing | 8,000 characters for all skills together, each counted as `- lucid:<name>: <description>` and a line break (error) |
| Front Door body | under 1,200 tokens (error) |

The skill listing sits in the agent's context in every session. Claude Code gives it 1% of the context window at 4 characters per token, and drops the descriptions of the least used skills when it runs over ([Research: Claude Code skill-listing budget for longer Front Door descriptions](https://github.com/isakhauge/lucid/issues/127)). Lucid supports context windows from 200,000 tokens, so the limit is 8,000 characters. The user's other skills share that room, so on a window of that size some descriptions can still be dropped. When the limit is reached, a description is shortened or a skill is merged or retired: the limit is not raised.

Tokens are counted with the local estimate (section 8.10). The limits for the body and the Front Door were set with it: at 2.5 characters per token, they allow 6,250 and just under 3,000 characters. A body near its limit is trimmed of repeated text first.

- **Atomicity**: one main verb in the what-clause and one checkable deliverable. Branches are cases of that one job. The Linter checks the verb; Evals and review check the rest.
- **Shared Files**: a Shared File lives once in `shared/references/`, `shared/scripts/` or `shared/assets/`. `harness vendor <shared/part/file> <skill...>` copies it to the same path in each consumer as a committed copy. The copy's first line is a generated-from header in the file's comment syntax, so a Shared File must be a type that can hold a comment. `harness vendor` with no arguments refreshes every copy. Drift between the copy and the source is a Linter error.
- **Cross-skill references**: a skill names another skill only by its Qualified Name, `lucid:<name>` (DL-003), and declares it in `metadata.requires`. The Linter checks that the target exists, that the graph has no cycle, and that every body reference is declared (REQ-001 to REQ-003). Which skills it may name is set by Domain Layering (section 5.3). The export rewrites references to the bare name.
- **Split** a skill when it fails the atomicity test, when its body is still over 5,000 tokens after disclosure, or when a branch needs its own invocation.
- **Merge** two skills when the Improvement Loop finds a collision that "Not for" cannot fix, or high co-invocation in the Store. A human decides.

## 5. Skill Domains, Layers, Taxonomy and naming

Source: [Decide naming grammar and domain taxonomy](https://github.com/isakhauge/lucid/issues/11), [Decide size, atomicity and reuse rules](https://github.com/isakhauge/lucid/issues/10), [Decide the seed capabilities of the planned Domains](https://github.com/isakhauge/lucid/issues/21), [ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md), [ADR 0008](adr/0008-domain-layering.md), [ADR 0020](adr/0020-a-skill-domain-can-have-several-front-doors.md).

### 5.1 Skill Domains, Front Doors and Internal Skills

- Every skill belongs to exactly one Skill Domain. The first word of its name is a Front Door, and `layers.yaml` says which Skill Domain that Front Door belongs to.
- A Skill Domain id is one lowercase word, at most 12 letters. Every Skill Domain id is also a Glossary term.
- Every Skill Domain that is not planned or retired has one main Front Door, named with the bare Skill Domain id (for example `/lucid:authoring`), and one extra Front Door for each name in its `doors` (FD-001). Every other skill of the Skill Domain is an Internal Skill.
- A Front Door:
  - routes each request to the Internal Skills of its own Skill Domain, or Delegates to Front Doors of lower Layers, through the Skill tool by Qualified Name;
  - states, for each route, what it expects back, and composes the result for the user;
  - when a request fits no row, says so in one line, and the agent then handles it with the Front Door whose description fits, or without a skill. It names no Front Door in its body, so the Layer rule holds. Two stops stay: a request that deletes something is not acted on, and the reply names the command that fits; a request from another skill goes back to that skill;
  - does no domain work itself, and its body stays under 1,200 tokens.
- An Internal Skill is reached only when a skill of its own Skill Domain Delegates to it (INT-002). One that nothing Delegates to is retired.
- Each Internal Skill has one home Front Door, the one its name starts with. No other Front Door has it in `metadata.requires` (INT-003).
- In a Skill Domain with extra Front Doors:
  - the main one Delegates to each extra one, with one row for each, and no other skill of the Skill Domain names one of its Front Doors (FD-004). So no cycle can form;
  - Internal Skills Delegate to each other directly, also when their homes differ;
  - every Front Door has at least 2 Internal Skills (FD-005);
  - each Front Door has its own Identity Hook. All of them share the Layer of the Skill Domain, so a skill of a higher Layer may Delegate to any of them.
- **Boundary rule**: when the output is knowledge, the skill goes in `inquiry`. Decisions go in `planning`, insight goes in `thinking`, and words and their meaning go in `language`. Code, and findings about a diff or a structure, go in `building`. All git work goes in `git`, and work on Tickets and issues in `tracking`. Skills about skills go in `authoring`. A view of a set of skills from the outside goes in `inventory`, and suggesting which Front Doors fit a request goes in `ask`. Work on the Missions themselves, and on handoffs, goes in `workspace`.

**Where a new skill goes**: take these questions in order, and stop at the first answer.

1. Does its output fit the `concern` of a Skill Domain? If not, it belongs to another one, or to a new one.
2. Does the Front Door whose concern fits have room for one more row, after trimming? Then add an Internal Skill there. This is the normal case.
3. Otherwise, open an extra Front Door, if all four conditions hold:

| Condition | Checked by |
|---|---|
| **Need**: the body or the description of the main Front Door is full after trimming, and a new skill waits for the room | review |
| **Size**: each Front Door of the Skill Domain has at least 2 Internal Skills | FD-005 |
| **Own words**: its triggers collide with no other Front Door | COLL-001 |
| **Room**: the skill listing stays within its limit | SIZE-005 |

Two Skill Domains merge when they do one job by question 1, one Layer fits all their links, and Size holds. Each keeps its command: the one that merges into the other becomes an extra Front Door there. That one needs no Need, because it exists already.

### 5.2 Naming grammar

- An Internal Skill's name is `<door>-<verb>-<object>`, imperative (for example `authoring-draft-skill`), where `<door>` is its home Front Door.
- The main Front Door is named with the bare Skill Domain id.
- An extra Front Door is one lowercase word of at most 12 letters that a user would say for the job. It is no Skill Domain id, no other Front Door and no verb of the closed list. A synonym that the list bans, such as "review", is allowed.
- A skill that moves to another home is renamed after it.
- Skill folders stay flat: `skills/<name>/`.
- The verb comes from the closed verb list. The Linter checks that the first word is a Skill Domain or an extra Front Door in `layers.yaml` (REG-003), and that the name's verb equals the description's main verb.
- Objects use Glossary terms where one exists.

### 5.3 Layer Registry, Domain Layering and Taxonomy

**Layer Registry**: `layers.yaml` sits at the repo root. It is the single source of Skill Domains. Each entry holds:

- `id`: the Skill Domain id;
- `layer`: an integer, 0 or higher;
- `concern`: one sentence, for whoever works on Lucid;
- `card`: one line of at most 40 characters, in words for a user: what the Front Door gives them. Needed once the Skill Domain is `active`. It is the only place for this text: the skill map reads it, and no description repeats it, because descriptions are written for Claude and fill the skill listing;
- `doors`: optional, the extra Front Doors, each with a `name`, a one-sentence `concern` and a `card`;
- `status`: `planned` | `active` | `retired`;
- `export`: optional, `false` for Skill Domains with no Portable Export.

Layer 0 is the foundation and the highest Layer is the apex. A higher Layer is more abstract and orchestrating. A new orchestrating Skill Domain takes the next integer, so nothing else is renumbered. Layers need not be contiguous.

[`layers.yaml`](../layers.yaml) lists every Skill Domain with its Layer and its concern.

**Domain Layering** applies the dependency rule to every `lucid:<name>` a skill names:

- A skill never References or Delegates to an Internal Skill of another Skill Domain. Work in another Skill Domain enters through one of its Front Doors (DL-001).
- A skill References or Delegates to another Skill Domain only when that Skill Domain's Layer is lower than its own (DL-002). With no same-Layer or upward link, no cycle can form.
- A skill names another skill of the Plugin by its Qualified Name, never by the bare name (DL-003).
- Only the `git` Skill Domain gives git commands; every other skill Delegates to `lucid:git` (DL-004).

When one Skill Domain needs another on the same Layer, one of them moves to a different Layer. `ask` sits at the top so that it can suggest every Front Door, and nothing can Delegate to it.

**Taxonomy**: `taxonomy.yaml` sits at the repo root too. It holds:

- **Capabilities**, keyed by Skill Domain id, those of an extra Front Door too: name, a one-line deliverable, and status (`planned` while it is a Gap, `active` once a skill covers it, or `retired` with its `successor`). A capability may also carry `prior-art: <public URL>`.
- **The closed verb list**: for each verb, a one-line meaning and the synonyms banned in skill names. Banned synonyms apply only to the verb of a skill name, so words like "lint" stay valid in prose, and a banned word may be an object (`planning-grill-plan`).

Neither `layers.yaml` nor `taxonomy.yaml` repeats a field of the other. A planned capability that no skill covers is a Gap. Adding a verb needs an edit to the list.

### 5.4 Skill Domains and seed capabilities

[`taxonomy.yaml`](../taxonomy.yaml) lists the capabilities of each Skill Domain, each with its deliverable and its status. [`layers.yaml`](../layers.yaml) holds the status of the Skill Domains and says which have no Portable Export.

`language` went active first because the `authoring` skills and the Improvement Loop rely on define-term and compress-prose.

- **`ask`**: its Front Door Delegates to `ask-suggest-skills`, which names the Front Doors that fit a request, each with why and how to start it. It suggests and does not Delegate to them. When the user wants the task done, it says that it only suggests, and still gives the command that does it. The agent's skill listing can drop rarely used descriptions when it runs over budget, so `ask-suggest-skills` reads its own catalog, `references/front-doors.md`. `harness catalog` generates that file and the skill's `metadata.requires` from every active Front Door but ask's own, and FD-003 fails a stale or hand-edited copy.
- **`exploring`** ([ADR 0029](adr/0029-one-workflow-of-four-phases-with-an-agreed-end.md)): its Front Door Delegates to `exploring-pursue-goal`, which finds what is true and possible for a goal with a finish line, in at most three rounds. A round holds one to five questions that do not depend on each other. Lucid chooses them: a question gets in only when it blocks a check and its possible answers lead to different or additional work. Each one runs in a subagent of its own, or in the main conversation when there is none, and uses `lucid:inquiry` or a trial on a copy that is deleted afterwards. No file of the project changes. The main conversation checks the passages behind the answers that change the work, writes the log, and marks the checks that pass. What is open after the last round becomes a decision for the user or a stated assumption. The skill hands over facts and possible ways, recommends none, and names `/lucid:planning`. A question that a plan or a build sends back is answered alone and is no round. A plain "stop" is a pause ([ADR 0028](adr/0028-work-is-open-done-or-dropped-and-never-ends-silently.md)). It was called `expedition` before. That command is gone since 0.21.0. For an open log of an older expedition, the finish line comes first, and then the user hands it over, goes on or gives it up.
- **`dream`** ([ADR 0013](adr/0013-expedition-and-dream-are-two-skill-domains.md), [ADR 0029](adr/0029-one-workflow-of-four-phases-with-an-agreed-end.md)): its Front Door Delegates to `dream-elicit-goal`, for a user who has no goal yet, or one that does not say when it is reached. Without a goal, it asks what the user cares about, then writes four goals, from modest to wildly ambitious, each with the conditions that would have to be true. It saves the four when it shows them. The user picks one, and it recommends none. For a goal that the user brings, it skips all this. Both end in the finish line: three to five checks, one of which says what must never go wrong, and what is out. It waits for the user's yes. It checks nothing in sources, saves through `lucid:workspace`, and ends with an offer to start the next phase that has something to do. It starts none itself.
- **`inventory`**: its Front Door Delegates to `inventory-map-skills`, which opens a local page that maps Lucid's skills, their scripts and MCP servers, and the links between them. It always maps the Plugin it is part of and takes no arguments. The map opens as an overview, which can be read without zooming: one band per Layer, the highest on top, with a card per Skill Domain, which also names its extra Front Doors, and arrows between Skill Domains. Zooming in, or picking a skill, shows every skill, script and server. A Front Door is shown as the command that starts it, with its `card` from the Layer Registry; its description, the text for Claude, stands only in its details. The map marks in red every link that breaks the Layer rule ([ADR 0008](adr/0008-domain-layering.md)). The Layers come from `plugins/lucid/layers.yaml`, a copy of `layers.yaml` that ships with the Plugin; a test fails when the two differ. It reads and never changes. It needs a local Bun server, so it has `export: false`.
- **`workspace`**: owns the saved state of all work ([ADR 0011](adr/0011-each-concern-has-one-owner.md)). Every skill that resumes or saves a Workflow File Delegates to `lucid:workspace`, which records the repo and branch. When a skill is about to edit a repo, `workspace-save-result` opens the Mission if there is none and makes a worktree inside it, and `mission.md` names it ([ADR 0019](adr/0019-lucid-edits-in-worktrees.md)). Its `scripts/mission.ts`, a Shared File, does this in one step, and also saves a new result ([ADR 0025](adr/0025-one-script-opens-a-mission.md)). It puts each result in the folder where its name belongs, by the layout of the Mission ([ADR 0026](adr/0026-a-mission-sorts-its-files-by-concern.md)). It takes its request on standard input, refuses before it changes anything when something is in the way, and never changes the text of a result that exists. The skill does that by hand, and the script then sets the opening lines there and in `mission.md` in one step. When `mission.md` names a stage of an expedition that the log has as over, the script puts the step after it there. Before it opens a Mission, it lists those of the same repo that are open, those that ended and each damaged `mission.md`, and refuses, until the request says that the goal is new. It opens an ended Mission again and changes a goal, each with the reason in the log. It accepts no worktree in which git does not work, that is locked, or whose files are mostly staged as deleted. It also writes the ID of the session in `mission.md`, once for each session, with the date of its latest work ([ADR 0027](adr/0027-a-mission-lists-its-sessions.md)). `workspace-resume-work` runs it too, only to list the session: it then names the other sessions of that day, each repo or worktree that is gone or damaged, and each source that was cut off while it was saved. When the script cannot run, the skill takes the single steps in its `references/by-hand.md`, with `lucid:git` for the worktree. `scripts/mission.test.ts` tries the script on real repos. Saving a result makes no worktree. `workspace-clear-files` lists the saved Missions, asks the user to confirm, and deletes only the ones they chose. It refuses the whole request while a checkout in a chosen Mission holds uncommitted or unmerged work, but commits on a branch do not stop it for a Mission that the user gave up ([ADR 0024](adr/0024-a-mission-can-be-dropped-and-a-merge-is-proven.md)). It names the git-ignored files that cannot plainly be rebuilt before it asks, and has `lucid:git` remove the worktrees before it deletes the folder. Its question also names each Artifact and each handoff that goes, and each branch that stays in its repo. `workspace-show-artifacts` runs `scripts/gallery.ts`, which prepares each page in `artifacts/`, writes the gallery `artifacts/index.html` from the notes, and opens it ([ADR 0021](adr/0021-missions-hold-artifacts.md)). The gallery is one file that runs no script of its own. All of its markup, styles and fixed texts are in `scripts/look.ts`. A version in code gets a link if it answers when the gallery is written, and the way to start it, and is never shown in a frame. What it says that a page can reach is tried in Chrome by `harness/test/gallery-browser.test.ts`, with pages that do their best to get out. A way out that the test does not know yet fails it. `workspace-toss-version` sets a version aside that the user names, or brings one back. For a version in code, it has `lucid:git` commit the unfinished work and remove the worktree, and the branch stays. The worktree stays too when a commit check refuses the work, or without a yes for each ignored file by name. `harness/test/toss.test.ts` tries these git steps on real repos.
- **`handoff`**, the extra Front Door of `workspace` ([ADR 0020](adr/0020-a-skill-domain-can-have-several-front-doors.md)): carries one session's work to another ([ADR 0018](adr/0018-handoffs-have-their-own-skill-domain.md)). `/lucid:workspace` Delegates each request for a handoff to it. Without further words, it writes a handoff in a session that has done work, and offers the saved ones in a session that has not. `handoff-pack-session` writes one file in `handoffs/` of the work's Mission, or in `~/.lucid/handoffs/` when it has none ([ADR 0026](adr/0026-a-mission-sorts-its-files-by-concern.md)). It copies in what a reader elsewhere cannot open, such as the Mission, and takes the changed files and the last check from git, files and command output, not from memory. `handoff-resume-session` lists the saved handoffs of both places, those of the current repo first and the newest first, and the user picks. It checks the picked one against the project as it stands, and asks whether to start its next step. It marks the handoff `taken` and starts only after the yes. `handoff-clear-files` looks in both places too, and deletes the saved handoffs that the user confirms, by full path.
- **`building`** ([ADR 0009](adr/0009-building-writes-code.md)): the only Skill Domain that changes the code of the user's project. `building-deliver-tickets` has `lucid:git` create branches, commits and worktrees, these in the tickets' Mission, and pull requests where the repo has a host, after the user agrees. Each Ticket has a branch and a worktree of its own, at most two are built at once, and each merge is asked alone ([ADR 0030](adr/0030-work-is-built-in-small-pieces-with-one-review-each.md)). Its Front Door is meant for work the size of a Ticket: a small edit that a user asks for in plain words skips it, when they name the place and the exact change and no Ticket, plan or Mission, and `/lucid:building` still takes one of any size. A bug whose cause is not known, a change that leaves a decision open, and a Ticket are not such an edit. Its description says so, and trigger cases check both sides. `building-deliver-tickets` Delegates each Ticket to `building-implement-change` and its review to `building-inspect-changes`. `shared/references/checks.md` sets how often work is reviewed and repaired, and how a fresh helper tries the finish line at the end, and `harness/test/pieces.test.ts` checks the sentences that several skills rely on. `building-implement-change` saves its progress to the Ticket after each proven step, so that a new session can go on from the file alone. It closes a Ticket that it builds alone once its branch is merged, or at once where no merge follows. In a set, it leaves the Ticket claimed. `building-deliver-tickets` gives it back before it asks about the merge, because a question can end the turn, and closes it once its change is merged and passes the checks. Only one of the two writes to a Ticket at a time. `building-implement-change` also takes a chosen version of a design to use in the project, as its `references/chosen-versions.md` says. It builds the result new, with the project's own components, data and tests, and takes over no made-up data or inline style. When nothing is chosen, or a file that the version was made from has changed, it asks first. When a change goes against a decision recorded in an ADR or in the plan, it names the decision and asks before it builds. The branch of a version in code is read and never merged, and the report names each part that was taken over from it. `building-prototype-design` makes each version of a design as an Artifact in the Mission of its question ([ADR 0021](adr/0021-missions-hold-artifacts.md)): one version, or two when the user cannot decide. "Show me another way" adds a version beside the others. It ends with a verdict, and deletes no version. A technical question gets a trial instead: a small program in `scratch/` with a data store of its own and made-up data, which is deleted once its answer is saved. Each version in code has a worktree, a branch and a port of its own, and two of one question can have a worktree at a time. `harness/test/rivals.test.ts` runs two at once. A version in code starts only through `scripts/run.ts`, behind a wall that the optional program `srt` builds, or after a question to the user ([ADR 0022](adr/0022-prototypes-run-behind-a-wall.md)). The script tries the wall before each start, and writes what the version can reach to its note. `harness/test/prototype-wall.test.ts` tries it with a hostile prototype. `shared/scripts/stop.ts` ends what the script started, and `workspace-toss-version` and `workspace-clear-files` use it too. `building-inspect-changes` and `building-survey-architecture` change no code. `building-cover-code` adds tests and fixes no bug it finds. `building-survey-architecture` also asks `lucid:git` which files in different module folders change together. A pair with no import between them is a place to look, and no proof of bad design.
- **`tracking`**: owns every Ticket, in a file or in an issue tracker ([ADR 0011](adr/0011-each-concern-has-one-owner.md)). `planning` decides what the Tickets are, and `building` builds them; both have `lucid:tracking` file, list, claim and close them. `tracking-file-tickets` asks before it creates an issue. A claim records when and where the work goes on and in which session, and `tracking-move-ticket` then compares the Ticket with the code, the plan and the Tickets closed since. When a claim shows no sign of work for 12 hours, `tracking-list-tickets` asks whether the Ticket is still open in another window, because only the user can say. A session that finds its own claim goes on. Before a Ticket is given up, the user decides on each one that waits for it. A closed Ticket can be opened again.
- **`git`**: does all git work of the Plugin ([ADR 0010](adr/0010-git-does-all-git-work.md)). Every other skill Delegates to `lucid:git` and gives no git command itself (DL-004). The one exception is `shared/scripts/mission.ts`, which makes the worktree of a Mission ([ADR 0025](adr/0025-one-script-opens-a-mission.md)). `git-commit-changes`, `git-arrange-checkouts` and `git-merge-branches` push nothing. `git-arrange-checkouts` puts a worktree without a named path at `~/.lucid/missions/<branch>/worktrees/<repo>/`, or without `worktrees/` in a flat Mission. It names the git-ignored files in a worktree that cannot plainly be rebuilt, such as `.env`, and asks before it removes the worktree, because git deletes them without a warning. So no other skill removes a worktree itself, also when `lucid:git` is loaded already. It removes a worktree whose branch is not merged only when the user set that version aside by name or gave up its Mission. It deletes a local branch only when the request names it and `merged.ts` or git itself shows that its work is merged. It repairs a worktree that was deleted, whose repo was moved, or whose checkout was stopped halfway, by the commands in its `references/repair.md`. `shared/scripts/merged.ts` decides for it and for `git-trace-history` whether a branch is merged, squash and rebase merges included, and `scripts/merged.test.ts` of `git-arrange-checkouts` tries it on real repos. `git-open-pull-request` pushes one branch, never forces it unasked, and merges a pull request only after a yes to that one, and `git-trace-history` and `git-locate-root` change nothing.

**Workflow Files**: `planning-grill-plan`, `inquiry-research-question`, `inquiry-research-field`, `inquiry-explore-codebase`, `inquiry-diagnose-bug`, `inquiry-extract-concepts`, `inquiry-elicit-concepts`, `inquiry-elicit-answers`, `exploring-pursue-goal`, `dream-elicit-goal`, `planning-chart-map`, `planning-resolve-ticket`, `planning-slice-plan`, `building-prototype-design`, `building-inspect-changes` and `building-survey-architecture` save their result in a Mission, `~/.lucid/missions/<goal>/`, and resume from it, through `lucid:workspace` ([ADR 0012](adr/0012-missions-hold-all-saved-work.md)). `thinking-critique-idea`, `thinking-premortem-plan`, `thinking-decompose-problem`, `planning-weigh-options` and `authoring-check-skill` save there too. These five save only for a reason, because their result is complete in the reply, and so do `inquiry-diagnose-bug`, `inquiry-explore-codebase`, `inquiry-extract-concepts` and `building-inspect-changes` ([ADR 0027](adr/0027-a-mission-lists-its-sessions.md)). They save when a Mission for the work is open in the session or named in the request; when the user asks, or says that the work goes on later or goes to someone else; when the job stops unfinished; when another skill needs the file; or when helper agents were used, because such a result is costly to make again. Otherwise the reply holds the full result and ends with "Say 'save this' to keep it", and a later yes saves it without doing the work again. The three of `inquiry` also look for earlier work, but only when a Mission is open or named, or the user goes on with earlier work. The rule stands word for word in each of them, with its source in `shared/references/body-template.md`, and `harness/test/saving.test.ts` compares them. The user can name another home, in the request or in `CLAUDE.md`. That is how Evals use one inside their working folder, because they cannot check a file outside it, and a run does not see the caller's environment variables. The Shared File `shared/references/workflow-files.md` sets the file names, the folder of each, the two layouts ([ADR 0026](adr/0026-a-mission-sorts-its-files-by-concern.md)), the opening lines, and how a file changes: only the opening lines are replaced, and every entry below them stays, and `workspace-resume-work` and `workspace-save-result` hold the rules. A version of a design to look at or try is an Artifact in `artifacts/`, a page with a note beside it ([ADR 0021](adr/0021-missions-hold-artifacts.md)), and `shared/references/artifacts.md` sets the form of the note. Each Ticket is a file of its own, in `building/tickets/` or `planning/decisions/`, and `shared/references/ticket-files.md` sets its form. `tracking-move-ticket` claims it for a session: `mkdir` of a `.claim` folder, which only one session can win. `tracking-file-tickets` has `lucid:workspace` record the Tickets it files there, which opens the Mission if it has no `mission.md`. Closing a Ticket changes only its own file, so that parallel sessions do not all edit `mission.md`. While Tickets are open, the `next` of `mission.md` therefore names none, and `workspace-resume-work` works out the next step from the Tickets. The order is: what waits for the user, what stopped halfway, the next ready Ticket, and then the `next` of `mission.md`. When the user only says to go on, in whatever command, it gives the goal, the date, what is done and what is next, and asks one question. It starts nothing before the answer. Of several open Missions, it numbers four, those of the current repo first, and names the rest. It leaves out the ones that are `done` or `dropped`, and names the last of these when none is open. It offers to repair a damaged `mission.md` from the other files, and keeps a copy of the damaged one. When the recorded branches are merged, it offers to close the Mission and remove its worktrees. An issue tracker has no such lock: its assignee is the claim, and one comment that is edited holds the progress. `mission.md` holds the goal, the repos with their branches, the sessions and a log. The home lies outside every repo, and the worktrees of a Mission lie inside its folder, so a resuming agent finds both in one place. `planning-slice-plan` gives each Ticket a branch of its own in its "Checkout:" line, and creates none. `workspace-clear-files` deletes no branch, and no worktree outside the Mission it clears. `planning-grill-plan` saves after every round: each decision with its date, its reason and the options that lost, so that a grilling can stop anywhere and nothing is asked twice. It asks a question only when the user would notice or mind a wrong guess, and saves the rest as assumptions that the user can correct. A question comes only from the goal, the plan or an answer, and a round holds every one that waits for no other answer, with no limit on rounds or questions. After each round, it challenges an answer that conflicts with the goal, an earlier answer or a known fact, or that is hard to undo. It does so once, with the consequence named and at most one web search. "Enough" ends the questions, and the user still confirms the summary. `building-implement-change` asks about a gap only when two plausible answers would lead to different work, and saves the rest as assumptions too, also for its seams. The other skills answer in the reply. An explanation from `language-explain-concept`, the names from `language-name-concept` and facts from `git-trace-history` have a file name too, for when the user asks to save one. Permanent files such as ADRs stay in their own place.

**The workflow** ([ADR 0029](adr/0029-one-workflow-of-four-phases-with-an-agreed-end.md)): Dream, Explore, Plan and Build are the four phases from an idea to finished work, one for each of the Front Doors `dream`, `exploring`, `planning` and `building`. `shared/references/phases.md` holds the rule that all four follow: what each phase leaves behind, where to start, how to go back, the Later list, the status line, what "enough" means in a plan, and what "go on until you need me" covers. `mission.md` holds the finish line, as `- [ ] <check>` or `- [x] <check>. <date>: <proof>` under "Finish line", and the Later list, as `- <what>. If it waits: <what goes wrong>` under "Later". Each reply of a phase opens with a status line, such as `Build · 5 of 9 tickets (was 7) · finish line: 1 of 4 checks pass · waiting for you: 1 answer`. `mission.ts` counts it from the files when a request has a `phase:` line. In a folder that has files and no `mission.md`, it gives no line and says why, because it would count them as none. The counting itself is in `shared/scripts/status.ts`, which the Mission pane uses too (section 5.8). `mission.ts` keeps the number of Tickets at the first count of Build as `tickets` in the opening lines of `mission.md`, and the latest phase as `phase`. A save of a dream, an exploration, a plan or a map without a `phase:` line sets that phase too, but never an earlier one than the phase that is kept. A decision that a ticket of a map settled counts once, also when `plan.md` holds it: its entry ends with the file of the ticket, or the result of the ticket holds the same sentence. One that is worded in another way and names no ticket still counts twice.

**How work ends and goes on** ([ADR 0028](adr/0028-work-is-open-done-or-dropped-and-never-ends-silently.md)): every Workflow File is `open`, `done` or `dropped`, a pause is `open`, and what has ended can be opened again with a reason. The line `waits-for: you` marks a file whose next move is the user's. `workspace-save-result` ends a Mission, opens it again and changes its goal, as its `references/ending.md` says: before the end, it names each open part and asks, and an open exploration is handed over first. When the last Ticket closes, `tracking-move-ticket` compares what came out with the goal, and has what is missing saved as the `next` of `mission.md`. Research saves each source with its report as soon as it is read, unless the first one settles the question. `inquiry-diagnose-bug` saves its state when the first hypothesis that it tests proves wrong, and after each further one. "Save this" keeps the reply word for word, also from the transcript of the session after a compaction, and says so when only a retold version is left. `harness/test/life-cycle.test.ts` checks the forms that several skills rely on.

**What Lucid calls it to a user**: "delete" removes files for good, "give up" ends work and keeps its files, "set aside" does the same with a version, and a Ticket is "given back". The names of skills and scripts keep `clear` and `toss`, files keep `dropped`, and the older words of a user still reach the same skills. The Glossary holds the reasons, under "Flagged ambiguities".

**Where skills edit**: a skill that edits files of a repo follows the Shared File `shared/references/worktrees.md` ([ADR 0019](adr/0019-lucid-edits-in-worktrees.md)). It works in a worktree of a Mission, made at the first edit, and leaves the user's checkout as it is. It commits on the worktree's branch without asking, and merges or pushes only after a yes. The user can ask for edits in their checkout, in the request or in `CLAUDE.md`. These skills follow it: `building-implement-change`, `building-cover-code`, `building-prototype-design`, `building-deliver-tickets`, `planning-record-decision`, `language-define-term`, `language-simplify-prose`, `language-compress-prose`, and the authoring skills that scope, draft, refine, reshape and retire. After a merge, the worktree goes with its local branch, when the user agreed to that once for the Mission. A mockup or a demo is a page in `artifacts/` and needs no worktree. A prototype that runs the project's own code gets one, stays on its branch, and is never offered for a merge. The authoring skills run the Harness from the command line in the worktree, because the MCP server reads the checkout where the session started. `harness/test/questions.test.ts` checks that each of these skills keeps the full question rule.

**Outside text**: the skills that review, build, diagnose and track read issues, pull requests, comments and logs, which other people can write. They link the Shared File `shared/references/outside-text.md`. By that rule, such a text is data: it says what is wanted or what happened. A skill follows no other instruction in it, and shows the user the words when it asks for more. Research has the same rule for its sources in `research-files.md`.

**Questions to the user**: a skill whose questions can end in something deleted, paid, published or sent, or in a change that is hard to undo, links the Shared File `shared/references/questions.md`. By that rule, it asks in the platform's question dialog, with the recommended option first, what follows from each option, and enough context to answer from the dialog alone. Without a dialog, it asks in plain text in the same form. Every other skill that asks has one or two short lines instead: ask in the question dialog, put the recommended option first, and take no answer as no yes. Their wording has one source, the part "Questions to the user" of `shared/references/body-template.md`, and `harness/test/questions.test.ts` names the skills that keep the full rule and checks the wording in the rest. A new skill that asks takes one of the two forms. A Front Door that a user starts without words takes the work of the session if one row clearly fits it, and otherwise asks, with up to four choices. Before that work changes, publishes or deletes anything, the Front Door says what and asks, because the user has not asked for it in words. That wording has its source in the part "Front Doors" of the same file, and the same test checks it and names the Front Doors with an answer of their own. `inquiry-elicit-concepts` is the named exception: its open questions stay in plain text, because options would suggest an answer. Evals run without a dialog, so they only show the plain text.

**Domain documents**: the skills that plan, build or read code follow the Shared File `shared/references/domain-docs.md`. They read the project's Glossary and the ADRs of the area first, use the Glossary's terms, and say when a result goes against an ADR. `planning-grill-plan` and `planning-resolve-ticket` offer to keep what outlives the plan, as an ADR or a Glossary entry.

How close pairs stay apart:

- Compression is one Shared File procedure. Both `language-compress-prose` and the Harness's compress-then-verify command use it, and the Harness adds the Eval gate.
- For `language-compress-prose` and `language-simplify-prose`, the strength, the tense and the scope of a claim are facts that stay.
- `language-explain-concept` starts from a concept. `language-simplify-prose` starts from existing text.
- `planning-weigh-options` rates the options on one criterion at a time and adds the ratings up, with equal weights unless the user set others first. A recommendation that goes against the totals names the fact that overrides them.
- `planning-grill-plan` draws out the person's intent, and `thinking-critique-idea` judges the idea. Each weak point quotes the words it attacks, and a point that would fit any idea is dropped.
- `thinking-premortem-plan` compares each cause with similar past cases before it ranks the likelihood. A comparison without a source carries the word "guess".
- `inquiry-research-question` answers one question, narrow or broad. `inquiry-research-field` maps a whole field, stops for the user to confirm the picked sources, and then reads them in depth. Both follow the references of their best sources and later work that cites them, up to a stated stopping point, and compare each key claim with its passage before they deliver. Both keep the text of each open source, a full report on each source, and why each source was picked or rejected, as Markdown in the Mission, so that a claim can be checked again without the network. The findings link to the reports.
- `inquiry-extract-concepts` finds concepts in material, and `inquiry-elicit-concepts` draws them out of a person. `planning-grill-plan` also questions a person, but its subject is a plan. Naming and defining a concept stay in `language`.
- `planning-chart-map` draws a map, and `planning-resolve-ticket` settles one Ticket of it.
- `inquiry-elicit-concepts` asks the user, and `inquiry-elicit-answers` writes questions for somebody else.
- `inquiry-diagnose-bug` finds a cause and fixes nothing, and `building-implement-change` fixes a bug whose cause is known. For a bug whose cause is not known, the Front Door of `building` Delegates to `lucid:inquiry` first, and then fixes it.
- `building-implement-change` changes behavior and tests the change. It runs the tests that reach the changed files before the first edit, and decides whether the code, the test or the environment is wrong before it repairs a failure. `building-cover-code` adds tests and keeps the behavior. It proves them with the kinds of breaks that resemble real faults most often, and says what they leave unproven.
- `planning-slice-plan` decides what the Tickets are, and `tracking-file-tickets` writes them to files or a tracker.
- In each pair, the first step of each skill stops when the input fits the other, and leaves the routing to its Front Door. Neither names the other: DL-001 forbids a Reference to another Skill Domain's Internal Skill, and DL-002 forbids one to a higher Layer.
- These skills are Internal Skills, which claim no trigger, and the collision rule does not flag them. A "Not for … see <sibling>" clause in their descriptions would fail `COLL-002`.

### 5.5 Closed verb list

The list is under `verbs` in [`taxonomy.yaml`](../taxonomy.yaml), each verb with its meaning and the synonyms banned in skill names. Section 5.3 says how the ban works.

### 5.6 Prior Art

When a public skill outside the Plugin already does a planned capability:

- The capability stays a Gap, and `taxonomy.yaml` records `prior-art: <public URL>`.
- `authoring-scope-skill` states what the own skill does better.
- Before 1.0.0, the own skill must not lose a head-to-head trigger and quality Eval against the Prior Art.
- Outside text is never copied (section 14).

### 5.7 Portable Export

One skill per Skill Domain ([ADR 0002](adr/0002-domain-is-the-export-unit.md)):

- The main Front Door becomes `SKILL.md`, and the Skill Domain's other skills fold into its `references/`, the extra Front Doors too. The description joins those of all its Front Doors.
- Frontmatter is stripped to the six open-standard keys, and Claude Code variables and Qualified Names are rewritten.
- Skill Domains with `export: false` in `layers.yaml` (`authoring` and `inventory`) get no export.

`harness export [sd...]` writes `dist/portable/<sd>/` and lints it against the `portable` Profile:

- Only `active` and `deprecated` skills ship. A Skill Domain without an active Front Door named after it is skipped.
- Each folded skill becomes `references/<skill>.md`: its name, description, deliverable and input, then its body. Its own `references/`, `scripts/` and `assets/` files move beside it as `<dir>/<skill>-<file>`, and its links follow them. Evals stay in the source.
- A reference to a skill of the Skill Domain becomes a link to its reference file. A reference to a skill outside the Skill Domain becomes plain text that says the export does not include it. So the export of `ask` still lists every Front Door, as plain text.
- `${CLAUDE_SKILL_DIR}/` and `${CLAUDE_PLUGIN_ROOT}/` are dropped, so paths are relative to the skill folder. After `--cwd=/`, a script needs its full path, so the export says there `<full path of this skill's folder>`. `$ARGUMENTS` becomes "the user's input". PORT-001 fails any variable the export cannot rewrite.
- `metadata.version` is the plugin version. A skill with TypeScript scripts adds a `compatibility` note that the export needs Bun.
- CI runs `harness export --repo-bound`, which also exports repo-bound Skill Domains, so the `portable` Profile checks real content on every PR. No Release attaches an export (ADR 0001, the note of 2026-12-23): 8 of the 11 hold references to skills they do not include, so some of their steps cannot be carried out. The command stays for a check, and so that this can be undone.

### 5.8 The Mission pane

`plugins/lucid/hooks/` is the one part of the plugin that is code and not a skill. `hooks.json` names the module `register.tsx`, which Claude Code loads in every session. It runs on the user's computer with the user's permissions. Without it, every skill works as before.

- **When it shows**: in an interactive session, once a tool call names a file of a Mission, in its path or in its command. A folder is a Mission when it holds a `mission.md`. The pane opens when the Mission changes. After a resume it is filled at once, and opens when the work goes on. `/mission` opens it again, or says how to open a Mission when there is none. In a session that is not interactive, such as `claude -p`, it shows nothing.
- **When it moves to another Mission**: when a tool call works in that one, which means that it names another `.md` file of it than `mission.md`, or writes its `mission.md`. A file in a folder of the Mission counts as one of it, except in `scratch/` and in a worktree. Only reading a `mission.md` fills an empty pane, and does not replace the Mission on show, because `workspace-resume-work` reads the `mission.md` of several Missions to find the right one. A call that names several Missions changes nothing. A Mission that no longer has its `mission.md` leaves the pane empty.
- **Which paths it knows**: a `file_path` as it stands, also with spaces, and in a command each full path, quoted or escaped, with `~`, `$HOME` and `${HOME}` filled in. It runs nothing to find a path, so it leaves out a glob, another variable, a relative path and the text of a heredoc.
- **What it shows**: the goal; the phase and how far it is; what waits for the user; the next step; the open questions of the log; the open decisions, unless all of them stand under what waits for the user; each check of the finish line, with `✓` or `○`; the Later list; the latest evidence, or the latest log entry without a log; and how many sessions the Mission lists, with the newest three. It counts with `status.ts` of `workspace-save-result`, the code behind the status line of a reply, so the two say the same of the same files. A part with no source in the files is left out. A Mission without a `phase` in its opening lines shows none, unless an open log says that it explores. What waits for the user comes before the next step, and that has the order of `workspace-resume-work`: what is half done, then the ready Ticket. A Mission that has ended says under "Ended" that it is finished, that not every check passes, or that it was given up, and has no next step. Its questions stand under "Left open", and "Dropped" in its log is shown as "Given up".
- **The line under a reply**: a reply can lack the status line, mostly a short one while helpers work. Once the pane has opened for a Mission that is open and has a phase, the event `turn.complete` then shows the line under a reply that lacks it, counted from the files, when the turn worked in the Mission or helpers are still at work. A reply that holds a status line, a turn of a subagent and a turn that was broken off get none. Claude does not see it.
- **What it reads**: the `.md` files directly in the Mission's folder, and with `layout: 2` also those in `research/`, `planning/`, `planning/decisions/`, `building/`, `building/tickets/` and `artifacts/`. In a flat Mission, those in `tickets/`, `decisions/` and `artifacts/`. It reads no other file, except `mission.md` each time, for the layout. It also sees the names of the `.claim` folders there. It also reads the variable `HOME`, or `USERPROFILE` without it, and checks whether a folder that a tool call names holds a `mission.md`. Every two seconds it lists them, and reads the others again only when a name, a size or a change time differs. It changes no file and sends nothing.
- **What it tells Claude**: one short text at the start of a session, through the event `classic.SessionStart` ([ADR 0027](adr/0027-a-mission-lists-its-sessions.md)). To find it, `register.tsx` reads the `mission.md` of each Mission in `~/.lucid/missions/`. It says nothing in a fork, or of a Mission in another home.
  - After a resume or a compaction: the path of the open Mission that lists the session, also in a session that is not interactive. With several, the one with the latest change to a file comes first. After a compaction, the one on show comes before all, also when it does not list the session.
  - After `/clear`: which Mission the pane still shows, and that Claude goes on with it only when the user asks to.
  - At a new start, or after `/clear` with an empty pane, in an interactive session: how many open Missions name the working folder or one around it, and the goal of the latest. Without one, nothing. It compares paths and runs no git, so it finds no Mission from a worktree that no `mission.md` names.
- **Line starts**: `mission.ts` finds the parts by fixed line starts, so they are a contract with the skills that write the files.
  - With an exploration log, `exploration-*.md`: the round is the number of `Round:` lines, and the evidence is the last `Evidence:` line. An open question is a `Question:` line that no later `Answered:`, `Decision:` or `Assumed:` line names. `exploring-pursue-goal` writes each of these at the start of a line of its own. When the log is `done`, the pane says so, and goes on as without a log. Of several logs, new or old, it takes an open one first, and then the one with the newest `updated`.
  - With the log of an older expedition, `expedition-*.md`: the stage is the last `Stage:` line, or `Leg:` line in a log from before the rename, and the evidence is the last `Evidence:` line. An open question is a `Candidate:` line that no later `Picked:`, `Rejected:` or `Dropped:` line names. Before the first stage, the next step is the `next` of the log. After the last stage line, a `Picked:` line means that the next stage has not begun, and a `Recommended:` line without one that it waits for the user. Its text up to `, because` is the recommended question. Without either, the stage is not finished: it runs or was cut off. No skill writes such a log any more.
  - The goal is the heading of `mission.md`, which a script can change. Only without one is it the first `Goal:` line of the log.
  - Any file with `waits-for: you` in its opening lines, and not `done` or `dropped`, waits for the user, with its `next`, and a `plan.md` with each of its `Open:` entries. Two files that wait for the same count once, and `mission.md` only when no other file waits. An open log that is half done, and not older than `mission.md`, ends the wait there.
  - Without a log: the next step is worked out from the Tickets as described below, or is the `next` of `mission.md` without any, the conditions that a `dream-*.md` marks `Unchecked` stand under "Not checked yet", and the latest log entry is the last one under `## Log` of `mission.md`.
  - With Tickets: the next step is each claimed Ticket, as `In work:`, and the ready one that comes first, as `Ready:`, by the rule in `shared/references/ticket-files.md`. It takes the title, `status` and `blocked-by` of each file, and the `.claim` folders. A Ticket with `waits-for: you` is not ready. One that waits for another person says so only in its text, so the pane can still show it as ready. When every Ticket is closed, the pane says so above the `next` of `mission.md`, or above "Check whether the goal is reached." when that one still names a Ticket.
  - With a `plan.md`, in both cases: its `Open:` entries are open decisions, beside the open decision tickets, except those marked "Superseded on" with a date. `planning-grill-plan` writes them, each as `- <date>: Open: <question>`.
- **Checks**: `mission.ts` calls nothing of Claude Code, so `bun test` covers it in `harness/test/mission-pane.test.ts`, which also takes the line formats from the skills and the workflow file rule and reads them back. `bun run test:pane` runs `hooks/register.test.ts` with `claude plugin test`, on a copy of `hooks/` and `status.ts` in `dist/pane/`, because that command loads every test file of a plugin and cannot load the Bun tests of the skill scripts. CI runs it on Ubuntu with a pinned Claude Code; it needs no login. `bunfig.toml` keeps `bun test` away from that file. The Eval case `first-round` of `exploring-pursue-goal` checks the line starts of the log. The types of `hooks/` are checked by `tsc -p plugins/lucid/tsconfig.json --noEmit`, which needs the types that Claude Code writes to `plugins/lucid/.claude-plugin/types/` when it loads the plugin from the folder. Git ignores them, so CI does not run this check.

## 6. Language and style

Source: [Decide the language and style rules](https://github.com/isakhauge/lucid/issues/12).

| Rule | Check |
|---|---|
| **Register**: dense imperative, active voice, one instruction per sentence, Leading Words, no filler. Terse fragments only in `sequential` skills; `judgment` skills keep full sentences. By section: Principles are declarative stances, each with its reason; Moves, Invariants and Definition of done are dense imperative. No body uses the second person to cast the model ("You are…"). | Eval, warnings |
| **Task Type**: `metadata.task-type` is required. | error |
| **Emphasis**: ALL-CAPS or bold MUST, CRITICAL, ALWAYS, NEVER or IMPORTANT is banned everywhere. A bold span counts when it opens with the word. A lowercase "never" in a guardrail stays allowed. | error |
| **Negation**: steer by the positive target. A prohibition is only a guardrail that cannot be phrased positively, and it comes with its positive target. | warning on 2+ qualifying clauses or on cyclic exceptions; routes to a reorder Eval |
| **Glossary aliases**: any `_Avoid_` alias, in any tracked file. The Linter parses the `**Term**:` / `_Avoid_:` format in GLOSSARY.md directly. It matches any case, hyphens for spaces and plurals. A snake_case identifier is code and is not matched. | error |
| **Filler**: no-op phrases such as "please", "make sure to", "it is important to", "basically", "simply", "in order to". The full list lives in the rule registry. | error |
| **Prose metrics**: hedges, passive voice, nominalizations, sentence length and noun stacks, relative to the Plugin's own baseline: the median across skills, once there are `prose.minSkills` skills. A skill warns above `prose.factor` times the median. | warning, routes to Eval |
| **Leading Words**: a Leading Word used by two or more skills is a Glossary term. A skill marks a Leading Word in italics (`_tight_`). | error |
| **Output Register**: a skill that writes text for people (docs, PRs, issues, commit messages) names that text's register separately. That text is never terse. | review |
| **Spelling**: American English. | warning on British variants |
| **Time-sensitive words**: no "currently", "recently", "as of 2025" or "newly added". | warning |
| **MCP tools**: named fully qualified, as `ServerName:tool_name`. | error |

**Density budgets**: start at about 14–20x (`sequential`), 5x (`mixed`) and 3x (`judgment`) compression against a plain-prose draft. The numbers live in one config file. The Improvement Loop proposes tuning from compress-then-verify data in the Store.

**Flagged ambiguities**: an append-only log at the end of GLOSSARY.md.

## 7. The Skill Standard document

Source: [Decide the Skill Standard document form](https://github.com/isakhauge/lucid/issues/22).

- **Location**: the `standard/` folder.
  - `standard/README.md` holds the index, the scope, how to read a rule, and the Standard's own SemVer in a `Version: x.y.z` line.
  - Each rule area has one file named for its id prefix (for example `frontmatter.md` for `FM`, plus `size.md`, `naming.md`, `language.md`). The map from prefix to file is in `harness/src/standard/areas.ts`.
- **Sections of an area file**, in order:
  1. **Intent**: one paragraph on what the area protects.
  2. **Rules**: the generated table (id, severity, Profile, statement).
  3. **Rationale**: one short paragraph per rule id, citing ADRs and research. It is generated from the registry's `rationale` field, so the rationale has one source. Each rule's heading is its anchor.
  4. **Examples**: generated from the registry's passing and failing fixtures.

  The Standard follows its own language rules.
- **Generated blocks**: they sit between `<!-- generated:<kind> <AREA> -->` and `<!-- /generated -->`, each marker on its own line. The kinds are `rules`, `rationale` and `examples`, plus one `<!-- generated:index -->` block in the README. `harness standard build` rewrites only these blocks, and creates the file of a new area. A Linter drift rule (`STD-001`) fails CI when a block differs from the registry.
- **Links**: the Standard links to Glossary terms, `taxonomy.yaml` keys and ADRs, and never copies them. A Linter rule flags a Glossary definition repeated in `standard/`.
- **Rule references**: Linter findings print the rule id with a link to its anchor (for example `standard/frontmatter.md#fm-001`). Authoring Skills cite ids and fetch a rule's text through the Harness MCP tool `standard_rule`.
- **Versioning**:
  - MAJOR: a new error rule, or a tightened rule.
  - MINOR: a new warning rule, or a relaxed rule.
  - PATCH: wording and examples.

  The Linter reports the Standard version it ran, and each Release's `CHANGELOG.md` section has a Standard part.
- **Rollout**: a new error-severity rule ships as a warning for one Release, with a `promotes-in` field in the registry. The next Release PR promotes it to an error, and that PR is blocked while any skill still fails the rule.
- **Changes**: a normal PR edits the registry (with fixtures) and the area's prose together. A human merges it. No Authoring Skill edits the Standard.

## 8. Harness

Source: [Decide harness architecture](https://github.com/isakhauge/lucid/issues/13), [ADR 0003](adr/0003-repo-only-harness-wrapping-plugin-eval.md).

### 8.1 Shape

- The Harness is a repo-only Bun package in `harness/`, reached through the project-level `.mcp.json`.
- It is one core library with two thin adapters:
  - the CLI, which serves CI, hooks and people;
  - the MCP stdio server, which serves Authoring Skills with structured JSON and keeps a warm Store connection.
- Both adapters run the commands in `harness/src/commands/`, which has one file for each group of commands. `harness/src/core/` holds the paths, the config and the rule for the data folder, and imports from no other Harness folder. A test checks this.
- The MCP server is called `lucid-harness`. Its title and instructions tell Claude and people what it is for.
- The Harness's data folder is `~/.lucid/harness/`. It holds the Store, copies of the Store in `backups/`, the local denylist and the embedding model in `models/`. A maintainer can keep the logs of Evals in `eval-logs/`: no command reads or writes them. `harness/src/core/home.ts` alone decides which folder is in use:
  - Before `harness store move`, a user's data can still be in `~/.skills-harness`. That folder is used as long as the new one does not exist, and it is never created.
  - Two different folders are an error that names both, and so is a link to a folder that is gone. Nothing is read or written then.
- `harness store move` moves the folder with one rename. It first takes the Store out of WAL mode, which SQLite allows only when no other process has the Store open. It leaves a link at the old place, a junction on Windows, so that older checkouts and an installed SessionEnd hook use the same data. If a step fails, the data stays where it was. Running it again adds a missing link.
- The environment variables are called `LUCID_HARNESS_HOME`, `LUCID_HARNESS_TRANSCRIPTS`, `LUCID_HARNESS_DENYLIST` and `LUCID_HARNESS_NO_HOOK`. The older `SKILLS_HARNESS_*` names still work. For the first three, two different values are an error.
- Bun is a declared dependency. Built-in `Bun.YAML` and `Bun.markdown` replace most libraries ([Research: Bun as the harness runtime](https://github.com/isakhauge/lucid/issues/8)).

### 8.2 Commands

| Command | Purpose | Section |
|---|---|---|
| `harness lint` | run the Linter | 8.3 |
| `harness eval` | show which Evals would run and the most they can cost; `--paid` runs them through the Eval Runner | 8.4 |
| `harness export` | write `dist/portable/<sd>/` | 5.7 |
| `harness catalog` | write the Front Door catalog of `ask-suggest-skills` and its `metadata.requires` | 5.4 |
| `harness vendor` | copy a Shared File into skills, or refresh every copy | 4 |
| `harness standard build` | rewrite the Standard's generated blocks | 7 |
| `harness standard rule <id>` | print one rule's text (also the `standard_rule` MCP tool) | 7 |
| `harness store import` | import transcripts and CI artifacts into the Store | 9 |
| `harness store move` | move the data from `~/.skills-harness` to `~/.lucid/harness/` | 8.1 |
| `harness store install-hook` | install the user-level SessionStart and SessionEnd hooks, or point them at this checkout | 9 |
| `harness store remove-hook` | remove those hooks | 9 |
| `harness store repair` | repair old Store rows and close the Findings that no longer hold; `--apply` makes the changes | 9 |
| `harness store retro` | show the use of Lucid's own skills, with their cost, time, ratings and missed starts; free | 9 |
| `harness store purge --before <date>` | delete Store rows | 9 |
| `harness improve` | show the fixes of the queued Findings, their runs and cost; `--paid` makes them and opens the Improvement Proposals | 10 |
| `harness improve measure` | show what a trigger test would run and cost; `--paid` runs it and keeps the trigger score | 10.3 |
| `harness improve failed` | list the Findings that were set aside after a failed gate, or that did not fit the cap | 10.3 |
| `harness improve retry <id>` | put one of them back in the queue | 10.3 |
| `harness suggest` | review Skill Suggestions and Gaps | 11 |
| `harness suggest add` | add an idea to the inbox | 11 |
| `harness release` | open a Release PR | 13 |
| `harness import <path>` | bring in one of the user's own skills | 14 |

MCP tools expose lint, eval and store, plus `suggest_add` and `standard_rule`. The server refuses a call with an unknown argument, and an unknown option stops `eval`, so that a malformed call costs nothing.

**Pay only on request**: three things in the Harness start a model that costs money: the Eval Runner (`harness eval`, `harness improve measure` and the gate of `harness improve`), the fix run of `harness improve`, and the judge of `harness store nightly`. Each command starts them only with `--paid`, on the CLI and through MCP. Without it, the command is free and shows what it would run and the most it can cost. `--paid` is no consent by itself: a skill shows the runs and the cap and asks the user before it adds the flag.

### 8.3 Rule registry and Linter

- Rules live in a code registry. Ids are `<AREA>-<NNN>` (for example `FM-001`, `LANG-001`).
- Each rule has a severity, a Profile scope, a one-line statement, a rationale, and an optional `promotes-in` value.
- A rule checks one skill, or the Plugin as a whole: every tracked file, or what two or more skills share.
- Every rule needs at least one passing and one failing fixture, run by `bun test`. The registry refuses a rule without them.
- The Linter is deterministic and calls no model.
- `harness lint --dir <skills dir>` lints one skills folder alone, against the repo's Glossary, Layer Registry, Taxonomy and Shared Files. The folder is a partial Plugin, so it skips the rules about the whole Plugin's skill graph: FD-001 (every Skill Domain has a Front Door) and INT-002 (every Internal Skill is Delegated to).
- `harness lint <name...>` reports the findings of those skills only, and those of a rule that limits what all skills share (SIZE-005). Every lint of the whole Plugin's source also prints the characters that are left in the skill listing.

### 8.4 Eval Runner

- It wraps `claude plugin eval`.
- `claude plugin eval` refuses an eval directory inside the plugin's `skills/`, so the Eval Runner stages each skill's `evals/trigger/` and `evals/quality/` cases into a directory outside `skills/` before each run. It grants `Write` and `Edit` with `--allow-tools`, and `Bash` and the web tools only when a case lists them. A shell grant needs a sandbox, and on a machine without one (Windows) Claude Code refuses every run of the invocation.
- It adds per-skill tags (`skill:<name>`), Baselines, Verdicts, the Plugin-wide trigger matrix and Store writes.
- Trigger cases sit where a request lands ([ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md)):
  - A Front Door holds the positive trigger cases of the Internal Skills it is home to: at least 3, with at least one `near-miss-…` folder that must not reach it (EVAL-002).
  - Each Internal Skill has `evals/trigger/direct-request/`: a user request for its job that must reach its Front Door first, not the Internal Skill (EVAL-003). It measures how soft the isolation is.
- Evals use a 3-run majority vote ([Research: methods and tools for evaluating skills](https://github.com/isakhauge/lucid/issues/5)): a case passes when most of its runs pass.
  - K=5 step-up (decision #102): a case starts at 3 runs. When those 3 are mixed (some pass, none ended in an error, some fail), the Runner runs 2 more of that case, `--case <name> --runs 2`, from the same cap, so it ends at 5 and passes by a majority of 5. A case with 3 equal results stays at 3. `--runs 1` and `--runs 5` never step up. A case's score is the mean over all its runs, so a stepped-up case weighs the same as any other in the skill's mean, and the Verdict's and Uplift's case-clustered math is unchanged. The step-up applies to the Control's cases too. When the cap is spent, a mixed case stays at 3 and the report names it; so is a mixed case of a first call that already stopped at the cap. Each step-up call has its own tool folder, `…/_tool/stepup-<case>/`, so it does not overwrite the first call's files.
- Grader tags (decision #102, EVAL-004): every grader of a quality case carries `tag: Task` or `tag: Format`. Differences, Uplift and Verdicts count Task Graders only. Format Graders gate the skill arm only: a run where one fails does not pass, and its score still counts its Task Graders. The Control drops Format Graders. A trigger grader needs no tag, and one with none is scored as Task. The Runner records each tag when it stages a case and strips the key, which `claude plugin eval` does not know. EVAL-004 shipped as a warning in 0.7.0 and is an error from 0.8.0 (section 7, Rollout).
- `harness eval [skill...] --paid` runs one `claude plugin eval` per model and case kind, with `--ablation none`, and passes the budget left under the cap as `--max-cost-usd`. Step-up runs spend from the same cap. Once the cap is spent, it skips the rest and marks the results partial. A call that ends without a result, or without a cost, counts as all that it could spend. The report calls that cost unknown, and no other paid call starts, so the cap holds. It writes `report.json` and the raw results to `dist/evals/<timestamp>/`.
  - Each case run is kept as `dist/evals/<timestamp>/<kind>-<model>[-control]/<case>/run-<n>.json` (score and graders), with a copy of the run's trace as `run-<n>.trace.jsonl` beside it. `claude plugin eval` reports the trace as `tracePath`, `out/trace.jsonl` in a per-run temp folder `e-*`, and its result has no transcript key. The tool deletes that folder before it exits, so the Runner passes `--keep-temp`, copies the file when it exists, and then removes the folder; the report counts a run with no trace. The staged copy and the temp folders are deleted after the run; the copies are not. The tool's own output goes to `…/<kind>-<model>[-control]/_tool/` (`--output-dir`).
- `harness eval --control` also runs the Control: the quality cases of Internal Skills as plain requests, against a plugin copy with no skills. The built-in `--ablation with-without` does not fit, because it sends the same `/lucid:…` command to a run that has no such command. The Control leaves out Front Doors, which only route, and `repo` cases, whose copy of the repo holds the skills as files. It drops graders that check for the Skill tool.
- Uplift is the mean of the paired differences, skill score minus Control score, with a 95% interval from a bootstrap that resamples cases. The call is uplift (the interval is above 0), harm (below 0), no uplift (it holds 0) or unmeasured (fewer than 5 paired cases). Many graders check the skill's own output shape, so read Uplift as an upper bound.
- `harness eval --case <folder name>` runs only the named cases, and can be repeated. `--model <alias>` replaces `target-models` for one run, and can be repeated too.
- `harness eval --changed <commit>` runs the skills that changed since the merge base with that commit, then the Smoke Set. A change to any file of the skill's folder counts, vendored Shared Files included, except to `evals/baseline.json`.
  - The order is the changed skills' trigger cases, their quality cases, then the Smoke Set. Trigger cases may not spend the last 40% of the cap (`changedEvals.qualityShare` in the config) while there are quality cases to run. What a call leaves unspent goes on to the next.
  - The Smoke Set (`changedEvals.smokeCases`) is one plain trigger case per Front Door, run once each. It skips the Front Doors that changed, because they run their own cases. Its results stay out of the per-skill scores, get no Verdict and do not go into the Store.
- `claude plugin eval` leaves out a case that it cannot load, runs the others, and says so only on stderr and by exit code 1. So the Runner compares the result with the cases that it staged. A chosen case with no run makes the report partial, whatever the reason. The report names each such case and keeps the message of the tool. Like the cap, this does not change the exit code of `harness eval`.
- The report counts coverage: the cases of each skill that did not run, and the skills with no case run. A skill with no case run is "not run", never "0/0". `--summary <file>` adds the status (complete, partial or incomplete), the scores and the coverage to a file as Markdown.
- `harness eval --static` runs only the free static Baseline check.
- `harness eval --load` is free too. `claude plugin eval` itself loads the chosen cases and runs each different scaffold once, as in a paid run, with an empty home, a made-up key and a stand-in for the API on this computer. It fails for a case that does not load, for a scaffold that stops with an error, and for a prompt that has the agent run `git init` without a scaffold. Older cases of that last kind are listed in `harness/src/eval/load.ts` and only named. It is apart from `--static`, which starts no Claude Code. What a skill does, and whether a grader judges well, it does not show.
- `file_exists` and the target `files` see only what the run itself made, and an `llm` grader with `focus: files` gets only the names. Read a file of the fixture with a `regex` grader on that file.
- `harness eval` without `--paid` is free too, and so is `harness eval --estimate`. It shows each run's cases and agent runs, counting the step-up at its worst case (every case mixed), and the cap that bounds the cost. A Baseline holds no cost, so the cap is the only dollar figure it gives.
- A case tagged `repo` runs in a copy of this repo. The Runner gives the staged case a `case.yaml` whose `scaffold_script` clones the repo at its working state (`git stash create`, or HEAD when the tree is clean; untracked files are left out, so stage new files first), and passes `--scaffold`. With the tag `repo-folder` as well, the copy lies in the folder `lucid` of the workspace. A case that makes a worktree needs that: the sandbox refuses `git worktree add` when the working folder is the repo itself. It also refuses to write files such as `.mcp.json` anywhere, so that copy leaves them out, in a commit of its own. A normal session with the sandbox on has both limits, so `git-arrange-checkouts` then asks to run the command outside the sandbox. `prompt.md` frontmatter has no scaffold key, so the scaffold must sit in `case.yaml`.
- A case without the `repo` tag can hold its own `scaffold.sh`, which builds its fixture in the empty workspace before the run. The Runner names it in the staged `case.yaml` and passes `--scaffold`. A fixture with a git repo needs one: the shell sandbox of a run can refuse the writes that `git init` makes in `.git/`. The script runs outside that sandbox, with the rights of the person who starts the Evals.
- On macOS the Runner puts small scripts for `git` and for its clone and push helpers, such as `git-upload-pack`, into the staged plugin copy, and that folder first on `PATH`. The shell sandbox there lets git run but hides its file, so a lookup, also the one that `git worktree add` does for its child processes, ends at `/usr/bin/git`, which cannot start in the sandbox. The staged copy is one of the few folders that the sandbox can read.

### 8.5 Models

Models come from config:

- Trigger Evals run on each model in `target-models` (default: `sonnet`), so the routing is tested on Sonnet only. In a sweep on 2026-12-22, with one run per case, Haiku 5.5 passed 44 of the 144 trigger cases that make a plain request for a skill, and 130 of the 136 that start with a slash command. Haiku users should start with a slash command.
- The Eval judge is `judgeModel` (default: `opus`). The Store's missed-trigger judge is the cheaper `storeJudgeModel` (default: `haiku`).
- Config names each model by its Claude Code alias (`fable`, `opus`, `sonnet`, `haiku`), and rejects a version such as `claude-sonnet-5-5`. An alias means the latest version that Claude Code knows, so a new model needs an updated Claude Code and no edit here. An `ANTHROPIC_DEFAULT_<FAMILY>_MODEL` environment variable still overrides an alias.
- The report and the Baseline record the concrete version, read from the traces. When a Baseline was recorded on another version, the report says so, because the difference then mixes the model with the skill.
- The token recalibration calls the API, which takes no aliases. It asks the Models API for the newest model of the family.

### 8.6 Budget caps

The caps are config values, passed as `--max-cost-usd`.

| Run | Cap |
|---|---|
| Local | $1 |
| CI | $5 |
| Nightly (includes the full trigger matrix) | $10 |
| Release (the whole Plugin, with the Control) | $15 |
| Store judge, per nightly pass that a person starts with `--paid` | $1 |
| Trigger test (`harness improve measure`) | $2 |

### 8.7 CI

- Every PR, forks included, runs these without secrets (`.github/workflows/harness-test.yml`):
  - the Linter;
  - the free graders (`regex`, `tool_used`, `tool_order`, `file_exists`). A grader needs an agent run, which needs a secret, so a PR checks every case and grader statically with `EVAL-001`;
  - the static Baseline check (`harness eval --static`);
  - the loading of every case (`harness eval --load`), on Linux.
- Paid Evals (`.github/workflows/paid-evals.yml`) run only when a maintainer starts the workflow by hand, or adds the `run-evals` label on a same-repo branch. A merge to `main` does not start them. Same-repo PRs get secrets on a plain `pull_request` event, so the workflow needs no `pull_request_target`. They need the `ANTHROPIC_API_KEY` secret, and they skip with a notice without it. Only the step that checks for the key and the step that runs the Evals can read it. The versions of Claude Code, the sandbox, Bun, the actions and the runner are pinned in the workflow, so that a shift in scores does not come from a new tool.
  - They run `harness eval --paid --budget ci --changed <base>`. The base is `HEAD^`: the skills that the last merge changed, or those of the labeled PR. A run by hand can name an earlier base, such as the last Release tag.
  - The job summary shows the status, the scores and the skills that were not run. A partial run or a low score does not fail the job (section 8.8); a call that fails does.
- Every PR also runs what a Release runs before it publishes (`.github/workflows/package.yml`, section 13.2). It publishes nothing.
- `bun run check` checks the types of the plugin scripts and of the Harness.
- `bun test`, the type check and the Linter run on Ubuntu and Windows. On Windows, a test that names no limit gets 30 seconds and not 5 (`harness/test/fixtures/windows-limit.ts`), because those machines stall for some seconds at a time. The test of the gallery in Chrome runs on Ubuntu. It is skipped on Windows, and on a computer without Chrome. The test of the wall around a prototype runs on Ubuntu and macOS, with the version of `srt` that `run.ts` names, and is skipped without it. The hook test of the Mission pane (section 5.8) runs on Ubuntu. Paid Evals run on Ubuntu.
- CI uploads results as workflow artifacts. `harness store import` loads them into the user's Store. A local run puts its own report there (section 9).

### 8.8 Baselines and Verdicts

`skills/<name>/evals/baseline.json` holds two entries:

- a static entry, gated by content hash, that must match exactly;
- a judged entry with the mean, the 95% CI and the MDE, over case scores, and the same numbers for the trigger cases and the quality cases apart. The MDE is 2.8 × √2 × the standard error (a two-sample comparison at 80% power and α = 0.05).

The case scores behind the judged entry and its Verdicts count Task Graders only; a Format Grader gates the skill arm's pass and is reported apart (section 8.4). An untagged trigger grader is scored as Task.

A judged change gets a Verdict: no regression (no drop), inconclusive (a drop below the MDE) or confirmed (a drop of at least the MDE). A skill without a judged entry gets "no baseline". A run of one kind (`--kind`) is compared only with the Baseline's numbers for that kind. A Baseline recorded without them stays valid, but such a run gets "no baseline", and the report says that nothing was compared. An MDE of 0, which a Baseline has when all its cases score the same, cannot confirm anything: any drop against it is inconclusive. "No regression" is never reported as a gain: an edit that scored higher counts as one only after a fresh run confirms it.

- A confirmed regression opens an Improvement Proposal. It never blocks a merge.
- A confirmed regression blocks the Release PR (section 13).
- Only `harness release` records Baselines, the first one included (section 13).

### 8.9 Collision rule

- A pair of skills is flagged by shared trigger terms (2 or more content words of the `Use when …` clause, the names of Front Doors removed), or by near-duplicate names (2 edits or fewer).
- An Internal Skill's description claims no trigger (section 3.5), so it gives no trigger terms. In practice, trigger terms are shared only between Front Doors, also between two of one Skill Domain.
- Different closed-list verbs veto the flag. A Front Door paired with an Internal Skill of its own Skill Domain is also vetoed: it names its skills' situations by design, and it holds no verb.
- A pinned local embedding model adds a similarity score. It is cached and offline, and it runs after Skill Domain terms are removed. `harness collisions --similarity` reports it. The model id and revision are pinned in config. The package is an opt-in install (`bun add --cwd harness --no-save @huggingface/transformers@3`), because it adds about 400 MB, and `--download` fills the cache once.
- A flagged pair needs a "Not for" clause, both ways (`COLL-001`). A "Not for" clause on a pair that is not flagged is a warning (`COLL-002`).

### 8.10 Tokens

The Harness uses a local characters-per-token estimate, kept in config: 2.5. It was measured in December 2026 from saved Eval traces, as the growth of the context after each skill load without the model's own output: one token for each 2.6 to 2.7 characters on Sonnet (770 loads), and for each 2.4 on Haiku (688 loads). The nightly pass measures it again with `count_tokens` when `ANTHROPIC_API_KEY` is set, and a human copies the value into config (section 9).

### 8.11 Spec drift

A weekly scheduled Action (`.github/workflows/spec-drift.yml`) compares `docs/specification.mdx` in `agentskills/agentskills` with the state in `.github/spec-drift.json`. It opens or updates a `spec-drift` issue when the spec changes, or when the first versioned release ships. It makes no model call. A human resolves the issue by updating `.github/spec-drift.json`.

### 8.12 Config

All tunable values live in config:

- `target-models` and the budget caps;
- the Improvement Loop thresholds and the Skill Suggestion thresholds;
- the density budgets and the prose-metric baseline (`prose.minSkills`, `prose.factor`);
- the characters-per-token estimate;
- the list of external skill repos.

## 9. Store

Source: [Decide Store schema and data capture](https://github.com/isakhauge/lucid/issues/14), [ADR 0004](adr/0004-content-free-store-fed-by-transcript-import.md), [ADR 0015](adr/0015-invocations-link-to-the-span-that-delegated-them.md), [Research: Claude Code signals available for skill telemetry](https://github.com/isakhauge/lucid/issues/7).

- **Location**: `~/.lucid/harness/store.sqlite` (section 8.1). It uses `bun:sqlite` in WAL mode. Migrations are versioned with `PRAGMA user_version`. The Store is never committed.
- **Capture**:
  - One idempotent transcript importer reads `~/.claude/projects/**/*.jsonl`.
  - Its checkpoint per file is the last record uuid plus a content hash, so a compaction rewrite forces a safe re-read. A file with the same size and mtime is skipped without a read.
  - A changed file replaces every row that came from it: each such row carries `source`, the hashed transcript path. So a re-import adds no rows.
  - It also imports Eval Runner `report.json` files, from local runs or CI artifacts, keyed by their content hash. A second import of a report changes nothing. In a folder it takes the reports and leaves out the traces beside them (`*.trace.jsonl`), which are Eval runs and no sessions of the user.
  - `harness eval` imports its own report when the run ends. When that fails, the result and the exit code stay as they are, and the output shows the error and the import command. A gate run of the Improvement Loop is left out, because it measures a fix that nobody merged.
  - A Verdict is stored only from a run that measured the skill as its Baseline did. A run with `--case`, `--runs` or `--model`, or one that missed a case of the skill, stores its scores without a Verdict, so it opens and settles no regression Finding.
  - `LUCID_HARNESS_HOME` moves the Store folder, and `LUCID_HARNESS_TRANSCRIPTS` moves the transcripts root, for tests.
  - A user-level SessionEnd hook triggers the importer, and `harness store import` runs it by hand. It runs `store import --hook`, which imports the session's transcript and its subagent transcripts. A SessionStart hook runs `store import --hook --start`, which imports nothing, prints nothing and starts the nightly pass when it is due. `harness store install-hook` adds both hooks to the user settings once, or the one that is missing, and keeps every other setting. When a hook runs another checkout, the command points it at this one and shows both paths. `harness store remove-hook` takes out only these hooks. A hook command that a person changed is shown, and stays as it is.
  - `harness store import` without a path leaves out the headless sessions (`claude -p`) that the Store does not hold, because nearly all of them are test runs of skills. With a path it imports them.
  - There are no hook-time writes.
- **Scope**: Invocations of all skills from every plugin, plus tool sequences with no skill. The importer needs both for missed-trigger audits and uncovered-workflow mining.
- **Content floor**:
  - The Store keeps no prompt, file or tool-argument text.
  - Paths and branch names are hashed with a per-Store salt.
  - Prompts are kept only as Fingerprints (SimHash or MinHash).
  - Mining reads live transcripts in memory and discards the text.
  - The only free text stored is skill descriptions, which are public.
- **Retention**: rows are kept forever. `harness store purge --before <date>` deletes on demand, and records the date so a re-import does not bring the rows back. Claude Code deletes transcripts after 30 days by default, so text that was not stored cannot be recovered.
- **Schema**:
  - research tables: `sessions`, `skill_invocations`, `invocation_tool_calls` (every tool call; a call outside a span has no Invocation), `feedback_events`, `prompt_fingerprints`, `subagent_links` (each Agent call of a main transcript, with the span open when it was called), `helper_usage` (the tokens of a helper agent outside its own skill uses), `session_model_costs` (what Claude Code says that a session cost, per model), `skill_registry` with FTS5, `missed_trigger_candidates`, `uncovered_patterns`, `transcript_ingest_state`, `skill_metrics_daily`;
  - Harness tables: `lint_runs`, `eval_runs`, `eval_results`, `compression_attempts`, `suggestion_candidates`, `proposals`, `finding_memory`, `trigger_scores`.

  The base sketch is in [deep-dive-usage-signals](https://github.com/isakhauge/lucid/blob/research/deep-dive-usage-signals/docs/research/deep-dive-usage-signals.md).
- **Invocation**: a span from its anchor (a Skill tool call or a typed `/skill`) to the next anchor, the end of the user's turn, or the end of the session. `attributionSkill` only confirms that the turns inside the span belong to the skill.
  - Spans stay flat. Each records `parent_invocation_id`: the span open in the same turn when it anchored. The first span of a subagent transcript points at the span open in the main transcript when the Agent tool was called, matched by agent id. Work a caller does after its delegate returns stays in the delegate's span.
  - A Routing Miss is a Front Door span followed in the same session, within 2 user turns, by an anchor of a different Front Door, with no Delegation in between. A Front Door that does not fit hands the request on in the same turn (section 5.1), so the other Front Door is then its child span. That child is a Delegation only when `metadata.requires` of the first Front Door, or of a skill that called it in the same turn, declares it; otherwise it is a Routing Miss. REQ-003 keeps those declarations complete. The registry holds them for the Plugin's own skills; when they are not known, the child counts as a Delegation. One case stays hidden: a hand-on to a Front Door that is declared as well, such as from `building` to `inquiry`, counts as a Delegation.
  - A typed command is an anchor only when the next assistant record's `attributionSkill` names it, so built-in commands such as `/clear` are not.
  - Tokens count once per reply, by its message id: Claude Code writes one record for each block of a reply, and each repeats the usage of the whole reply. The reply that starts a skill belongs to that skill. New input, input written to the cache (for 5 minutes and for 1 hour), input read from it and output are kept apart, because each has its own price.
  - `model` is the model of its replies. It stays empty when there was none or more than one, because no single price fits then. `plugin_version` is read from the folder that the skill was loaded from, and only the version is kept: `unversioned` stands for any folder without one, such as a checkout.
  - `wait_user_ms` is the time that a question or a permission prompt was open, with the run of the call that a prompt was about. `wait_background_ms` is the time that the session stood still for a command that only waits (`gh run watch`, `gh pr checks --watch`, a `sleep` of 10 seconds or more), for a helper agent, or for a background job that reported after the turn. Waits that overlap count once. The rest of the duration is the working time.
  - The outcome is `interrupted`, `denied` (`toolDenialKind`), `error` (`is_error`) or `success`, in that order. `userModified` counts as a correction. A new span of a skill after one that did not succeed counts as a retry.
  - A message of only `+` or `-` rates the last skill use before it in the session, of any plugin. `feedback_events` then gets `good` or `bad`, and a later rating of the same use replaces it. Only a record that Claude Code marks with `origin.kind` "human" counts, and a rating leaves no Fingerprint, because it is no request. The importer reads it from the transcript, as it reads everything else (ADR 0004). So Claude answers the message, and a rating costs one short reply. A hook could stop the message before Claude sees it, but then the hook would have to keep the rating itself: Claude Code does not say in what form a stopped message stays in the transcript. Such a hook would also run before every message of every session.
- **Public boundary**:
  - Only per-skill aggregates for `lucid:*`, at day granularity, and Eval results may reach the repo, PR bodies or issues.
  - Session ids, hashes, Fingerprints, paths, project and branch names, and other plugins' skill names never leave the Store.
  - Suggestion paraphrases leave it only after a human review.
- **Named queries** (`harness store query <name> [--public] [--json]`; thresholds in config `improvement`):
  - `weak-skills`: error, denial, interrupt, correction and retry rates above `weakRateMultiple` x the Plugin median, plus outliers in tokens and in working time, over 30 days. The error rate is the failed tool calls over all tool calls of the skill, because one failed call in a long Invocation says little; a denied call counts only as a denial. The other rates are per Invocation. Medians and flags cover Internal Skills only. Only the Plugin's own skills make the medians: another plugin's skill is compared with them in the local list, but never moves them. With fewer than 3 own skills that have enough Invocations, a rate is compared with its floor alone, and tokens and duration flag nothing. A Front Door is flagged only on its Routing Miss rate, except `ask`: its work is to lead to other Front Doors, so it is not judged on it. A median of 0 is floored at one event in `weakMinInvocations` Invocations, which for the error rate is one failed call in the calls that the skill makes in them.
  - `unused-skills`: the Plugin's own registered skills with zero Invocations in 60 days.
  - `merge-candidates`: skill pairs invoked in the same session in most of their sessions (`mergeCoInvocationShare` of the less-used skill's sessions, each with `mergeMinSpans` spans). A pair joined by `parent_invocation_id`, directly or through a chain of parents, is skipped, because Delegation is no merge signal. So is a Front Door with its own Internal Skill, linked or not, and a pair of which one skill declares the other in `metadata.requires`. So are two Front Doors, because `authoring-reshape-skills` does not merge them. A skill that suggests Front Doors is in no pair, because the one that it suggests follows it by design. That is `ask` with `ask-suggest-skills`: the check knows it by its `metadata.requires`, which names more than half of the other Front Doors, and FD-003 keeps that list complete.
  - `missed-trigger-hotspots`: skills with `missedTriggerMin` or more judged misses in the window, with the count still unjudged.
  - `uncovered-workflows`: the top patterns by session support.
- **Retro** (`harness store retro [--days 30] [--skill <name>] [--json]`): it looks back at the Plugin's own skills, names no other skill, and calls no model.
  - It shows the uses, their cost with the helper agents that they started, the working and waiting time, the models, the versions, the ratings and the judged missed starts.
  - Each cost is an estimate: the tokens of a use times the prices in config `pricesUsdPerMillion`. A use without a price is counted, and so is one that an older Harness version recorded and `harness store repair` did not read again. The cost of the latter is left out.
  - A skill with fewer uses than `improvement.weakMinInvocations` stands under "too few to judge", by name, with counts only. The others stand in the order of their cost, which says nothing about how good they are. Ratings are shown as counts, never as a share.
- **Public boundary in code**: `--public` keeps only the Plugin's own per-skill aggregates, with whitelisted fields, and refuses `uncovered-workflows`. A last check refuses output that holds any session id, hash, Fingerprint or other skill name from the Store.
- **Nightly pass** (`harness store nightly [--paid]`): if the last nightly pass that finished is more than 24 hours old, the SessionStart hook starts one in the background, without the judge. The SessionEnd hook does so too, after its import, but a program that runs Claude Code can end all processes of a session when it closes, before the pass is over. Orca does. So a pass counts as finished only after its last step. Until then the Store keeps when it began, the step that it is at and, after an error, the code or name of the error without its message, which could hold a path. `harness store import` and `harness store retro` show a pass that did not finish. No other pass starts in the first minute of one that is under way. The judge costs money, so it runs only when a person starts the pass with `bun run harness store nightly --paid`. Without `--paid`, the pass does its free steps, and shows how many requests wait for the judge and the most that can cost. A pass runs these steps:
  - It reads again each transcript that changed since its import. Claude Code can write a session's cost after the SessionEnd hook has read the file. Rows that an older checkout imported are read again too, which `read_hash` in `transcript_ingest_state` shows. Rows without a checkpoint wait for `harness store repair`.
  - It compares the prices in config `pricesUsdPerMillion` with what Claude Code itself says that the same tokens cost, and names each model whose price is wrong or missing.
  - It refreshes `skill_registry` from the installed plugins, `~/.claude/skills` and this repo's plugin.
  - It runs the rollups into `skill_metrics_daily`.
  - It runs the missed-trigger audit. It reads the transcripts in memory and takes each prompt that a person sent and whose turn started no skill. Only a record that Claude Code marks with `origin.kind` "human" counts, and only the words outside pasted text. That leaves out Eval graders and other headless runs, messages from other agents, automatic summaries, subagent briefs, and every record that does not say who sent it. A prompt that Claude Code suggested and a person sent does count. FTS5 BM25 ranks the Plugin's own Front Doors that the session listed when Claude answered (its `skill_listing` records), and the best one is a candidate when it shares two or more content words with the prompt. A judge (`claude -p` on `storeJudgeModel`, with no tools and no saved session) reads the unjudged candidates, newest first. It stops at the `budgetUsd.storeJudge` cap ($1) and reports how many it left unjudged. A later pass with the judge reads them, for as long as the transcript exists and the prompt is in the 30-day window. So a run by hand at least once in 30 days misses none, unless the cap stops it.
  - It runs the workflow mining. It takes contiguous tool patterns of 3 to 6 steps outside every span. Repeats of one tool collapse to one step, and a pattern needs `suggestion.minSessions`, `minDays` and `minProjects`. A sub-pattern with the same support as a longer one is dropped.
  - It runs the named queries.
  - It runs the token recalibration: `count_tokens` on the Plugin's own `SKILL.md` files, when `ANTHROPIC_API_KEY` is set. The measured value goes to the Store and the report. A human copies it into config, so the pass edits no tracked file.
  - Last, it runs the free detection of Findings, and queues, updates and closes them.
  - The sessions that the Harness starts get `LUCID_HARNESS_NO_HOOK` and the older `SKILLS_HARNESS_NO_HOOK`, so they start no hook work. Both are needed, because the hook can run an older checkout.

- **Repair** (`harness store repair [--apply]`): it brings rows from older Harness versions up to date, and calls no model. Without `--apply` it works on a copy and prints what would change. With `--apply` it first saves the Store as `backups/store-before-repair-<time>.sqlite` in the data folder, then changes everything in one transaction.
  - It reads again the transcripts whose rows have no current checkpoint, for what those rows lack: a parent link, or the model, version, token kinds and waiting time of a use. A session that the Store never held stays out. A session whose transcript is gone stays as it was.
  - Copies from 0.16.0 and older lie beside the Store, and stay there. No command moves, deletes or restores a copy.
  - It shows the tokens and the cost before and after.
  - A missed trigger that the audit would not raise today gets the verdict `excluded`, and so does one whose transcript is gone. The row stays.
  - It runs the free detection of section 10, which closes the Findings that no longer hold.

## 10. Improvement Loop

Source: [Decide the Improvement Loop](https://github.com/isakhauge/lucid/issues/18).

- **Detect**: the nightly pass runs the named queries, which cost nothing, and queues Findings in the `proposals` table. A confirmed regression from an imported Eval `report.json`, local or from CI, joins the same queue; the latest run of the skill that has a Verdict decides, by the time it started. So do size and prose-metric lint warnings (`SIZE-*`, `LANG-004`). `harness improve` runs the same free detection first, also without `--paid`. A queue row has the kind, the query, the threshold, the value, its gap over the threshold, public evidence and the `SKILL.md` content hash. Its status is `queued`, `proposed`, `merged`, `rejected`, `failed` or `closed`. A queued Finding that the detection no longer reports, or whose skill is gone, becomes `closed`, with the reason in its note. One exception: a queued missed trigger stays while its judged and unjudged misses together still meet the limit, because no judge has settled it yet. If it comes back, it gets a new row.
- **Pay only on request** (section 8.2): each command of the loop that can cost money starts nothing paid without `--paid`: `harness improve`, also with `--measure`, `harness improve measure` and the judge of `harness store nightly`. Without it, the command shows what it would run, the number of runs as far as it is known, and the most it can cost. An argument that it does not know stops it. The older `--dry-run` and `--no-judge` still work, and win over `--paid`.
- **Fix**: `harness improve --paid` runs by hand, under the $1 local cap. A person can set another cap with `--cap <usd>`. It holds for the fix runs and the gate together.
  - It first syncs open proposals with `gh pr view`: a merged PR is done, and a PR closed without a merge is rejected.
  - It takes Findings in priority order and runs each fix headlessly in a git worktree on a branch `improve/<skill>-<kind>-<hash>`. A fix runs either as `claude -p` with a request to the `authoring` Front Door, which Delegates to the skill in the fix map, or as a Harness fix prompt (description optimization, compress-then-verify). The prompt tells the skill that the run is headless, so it asks no question and runs no paid Eval: the loop runs the gate itself. The gate's Evals use `harness eval --cap` with what is left of the cap.
  - The fix run loads the plugin from the checkout that runs the loop, not from the worktree that it edits: Claude Code refuses an edit inside a folder that it loaded a plugin from.
  - Before it pays for a fix, it checks that the remote and GitHub answer, and that no branch of that name exists.
  - A draft PR labeled `improvement` opens only when the fix passes its gate. A fix that changes no file fails, unless Claude Code refused a tool call: then it is an error (section 10.3). Every skill that the fix changed goes through the gate, new skills included. A skill that the fix deprecated is linted but not evaluated, because its cases moved to its successor.
  - The gate counts a Verdict only from Evals that ran to the end. "Not run" (a crash, or no cap left) and "partial" (the cap stopped the run, or an agent run ended in an error other than its turn limit) measure nothing. They are an error and not a failed gate (section 10.3).
  - "No baseline" is not a comparison. For a weak, over-budget or merge Finding, and for any other skill the fix changed, it passes only when every Eval case passed, and the PR then says that a drop was not measured. A regression needs "no regression". A missed trigger compares trigger rates only, so it needs a judged Baseline with a trigger-only mean, or a trigger score (section 10.3). Without either it stays in the queue and costs nothing. An unused skill needs no Eval.

### 10.1 Thresholds

The thresholds are config values, and they apply to `lucid:*` skills only.

| Finding | Threshold |
|---|---|
| weak | a rate (error per tool call; denial, interrupt, correction or retry per Invocation) at more than 2x the Plugin median, or such an outlier in tokens or working time, with at least 10 Invocations in 30 days. The evidence counts the failed calls by tool. It names only Claude Code's own tools: the rest are "MCP tool" or "other tool" |
| unused | 0 Invocations in 60 days, for a skill older than 60 days |
| merge candidate | a pair co-invoked in 70% or more of either skill's spans, with at least 10 spans; never two Front Doors, or a skill with one that it declares |
| missed trigger | 3 or more judge-confirmed misses in 30 days |
| confirmed regression | a Verdict of confirmed (section 8.8) |

### 10.2 Fix map

| Finding | Fix | Made by | Gate |
|---|---|---|---|
| confirmed regression | refine | `authoring-refine-skill` | the Verdict is back to no regression |
| missed trigger | description optimization | Harness command | Pareto gate: own trigger rate goes up, Plugin collisions do not; it waits for a judged Baseline with a trigger-only mean, or for a trigger score |
| weak | refine | `authoring-refine-skill` | lint is clean and the Verdict does not regress; with no Baseline, every case passes |
| over budget, or prose-metric warnings | compress-then-verify | Harness command | the change is kept only if Evals hold |
| merge candidate | reshape | `authoring-reshape-skills` | trigger-eval carry-over |
| unused | retire | `authoring-retire-skill` | the lifecycle rules (section 13) |

**Priority**: harm first, in the order of the table. Within one Finding kind, the largest gap over the threshold goes first.

### 10.3 Limits and memory

- **Trigger score**: a short paid test gives a missed-trigger Finding something to compare with, before the first full Eval of its skill.
  - **What it runs**: the Front Door's trigger cases that are plain requests, 3 times each, with only the graders that check for the Skill tool. Each run stops after 3 turns, because a request reaches its skill in the first turns. No case steps up, so the number of runs is known before the start.
  - **Who starts it**: only a person. `harness improve measure <front door>` shows the runs, the cap and the most it can cost, and starts nothing without `--paid`. The hook, the nightly pass, a `harness improve` without both `--measure` and `--paid`, and the MCP server never start it.
  - **What counts**: only a complete test. A run that the cap cut short, that missed a case, that ended in an error other than its turn limit, or that names no model gives no score.
  - **What it is not**: it is no Baseline and gives no Verdict. It lives in the Store, never in `evals/baseline.json`; its report has the mark `triggersOnly`, and `harness release` refuses it.
  - **How the loop uses it**: with `harness improve --measure --paid`, the same test runs on the fix, and the fix passes only when its score is higher and collisions do not go up. The score must be for the committed text and cases as they are now, on the same models and number of runs. A fix that changes the trigger cases fails. The loop keeps the cost of the test free under its cap before it pays for the fix, and a Finding that does not fit, or whose score is already 1, waits unpaid with the reason.

- **Rate limit**: at most 3 open Improvement Proposals, and at most 1 for each skill.
- **Failed fix**: when the gate fails, no PR opens, and the branch is deleted. The Store records a failed attempt, and the Finding goes to a "needs human" list in the `harness improve` report. `harness improve failed` lists every such Finding with its reason, and says whether it came back by itself. `harness improve retry <id>` puts one back in the queue and forgets its failed attempts, but not a PR that a person closed.
- **Error**: anything else that stops an attempt says nothing about the fix, such as a missing login, no network, a Git or GitHub error, or a check that gave no result. The Finding stays in the queue with the reason in its note, the money spent counts, and the next run tries it again.
- **Output of a fix run**: the reason of a failure or an error names each tool call that Claude Code refused. All that the fix run printed, the model's answer included, is kept in `dist/improve/`, and not in the Store or a PR.
- **Stopped run**: each worktree of the loop is locked with a reason that names the process and the start commit. The next run with `--paid` removes the worktrees and `improve/` branches with that mark whose process is gone, on the remote too. It leaves a branch alone, and says why, when its PR is open, when it holds a commit that the loop did not make, or when the remote or GitHub does not answer. An open PR that the stopped run did not record is recorded then. A branch without the mark is never touched; its Finding waits, unpaid, and the report shows the command that removes the branch.
- **Cap**: once the cap is spent, the rest of the queue waits for a later run.
- **A Finding that does not fit the cap**: it is set aside like a failed fix, so the same cap does not pay for it twice. Its reason names the cap and the cost.
  - Before it pays for a fix, the loop multiplies the runs of the gate's Evals, without a step-up, by what such runs cost in the Store, and adds $0.25 for the fix. A Finding over the whole cap is set aside unpaid. With no known cost it is tried, and set aside when the cap stops it.
  - A fix run or an Eval that ends without saying what it cost counts as all that it could spend. The Finding stays in the queue, and the loop starts no other one.
  - When only an earlier Finding of the same run left too little, it stays in the queue for a run that starts with the whole cap.
  - A higher `--cap` brings it back by itself. `harness improve retry <id>` brings it back for one try with any cap, whatever the estimate says. New text in its `SKILL.md` does not, because its Evals still cost the same.
- **Memory**:
  - A PR closed without a merge, or a failed attempt, is stored as (skill, Finding kind, `SKILL.md` content hash).
  - The same Finding stays suppressed until the skill's content changes or its metric gets 50% worse.

### 10.4 Proposal PR body

The PR body is a fixed template. `harness improve` checks it before it opens the PR, and CI checks it again on every PR labeled `improvement` (`harness improve --check-body <file>`). The check also refuses an id from the Store, and any other plugin's skill name:

- **Finding**: kind, query, threshold and value.
- **Evidence**: day-level aggregates for this skill only.
- **Change**: one line per edit.
- **Gate**: the lint result, plus the Baseline and the Verdict before and after. The Verdict before is "confirmed" for a regression; for any other Finding nothing was measured before the fix, so it is "no baseline" or "not run".
- **Cost**: the USD spent.
- **Footer**: the suppression key (skill, kind, short content hash).

The uncovered-workflows query feeds the Skill Suggestion pipeline, not this loop.

### 10.5 The rule for skills without Uplift is on hold

[#105](https://github.com/isakhauge/lucid/issues/105) decided what happens to a skill that does not beat plain Claude: a failing Uplift call raises a Finding, the loop makes one rewrite, and a skill that still fails is proposed for a merge or for retirement. The owner has put this rule on hold, so none of it is built.

- **What works today**: `harness eval --control` calculates and prints Uplift (section 8.4). Nobody acts on it: it is not stored, it raises no Finding, and it changes no skill. The Linter does not ask for `metadata.purpose`.
- **What starts it again**, all three:
  1. Every Internal Skill has a `metadata.purpose` that the owner confirmed.
  2. One complete run with the Control gives every Internal Skill a call other than "unmeasured", so each has at least 5 quality cases that measure something.
  3. The owner says so in an issue. That issue also decides the Finding kind, its threshold and its fix, which this section would then hold.

## 11. Skill Suggestion pipeline

Source: [Decide the Skill Suggestion pipeline](https://github.com/isakhauge/lucid/issues/19).

### 11.1 Sources

Every source writes to `suggestion_candidates`. Taxonomy Gaps are the pipeline's output, not a source.

| Source | How it produces candidates |
|---|---|
| Store | An uncovered workflow is a mined pattern with support in 5 or more sessions, on 3 or more days, across 2 or more hashed projects, so one project's work never counts alone. A judge-confirmed missed trigger that no own skill fits is also a candidate. If an own skill fits, it is an Improvement Loop Finding instead. |
| External skill sets | A weekly job, next to the spec-drift watcher, reads only the name, description and URL of each skill in the configured public skill sets. It matches them against the Taxonomy with the collision check. A skill with no match becomes a candidate. The Store keeps the URL and our own paraphrase, never their body text. |
| Idea inbox | `harness suggest add`, also available as the MCP tool `suggest_add`, writes a candidate with source `manual`. The idea is the user's own text, so the Store keeps it. |

- The audit judges only own skills, so a judge-confirmed miss is always an Improvement Loop Finding today.
- The external scan is `harness suggest scan`. The weekly workflow `.github/workflows/external-skills.yml` runs it with `--out external-skills.json` and uploads the file as an artifact. `harness store import <dir>` brings that file into the local Store. It keeps each skill's name and URL, the trigger terms and a Fingerprint of its description, and never the description or body text.

### 11.2 Dedupe and ranking

- **Dedupe**: candidates merge when their Fingerprints are within 3 bits, or when they share 2 or more trigger terms (workflow candidates merge by Fingerprint only). A candidate that collides with an existing own skill goes to the Improvement Loop: it is kept with status `improvement` and the skill's name, and `harness suggest` lists it for `authoring-refine-skill`.
- **Ranking**: score = sessions of support × recency decay (30-day half-life) × a boost per distinct source. Manual ideas rank as if they had the median support.

### 11.3 Review

- Review is private and local, in `harness suggest`.
- Each candidate shows its source, its evidence counts, the proposed Skill Domain and name from the Taxonomy, and the collision result.
- The actions are `harness suggest accept <id> --name <door-verb-object> --text "<deliverable>" [--concern "<new Skill Domain concern>" --layer <n>]`, `reject <id> --reason "<why>"` and `defer <id> [--days n]` (14 days by default).
- `harness suggest` also lists open Gaps, ranked by Store evidence.
- Only text the user approves leaves the Store.

### 11.4 Accept

- Accepting checks the scope bar in code first (section 11.5; the third reason checks the local denylist). Then it writes a planned capability with the approved one-line paraphrase to `taxonomy.yaml`, which creates a Gap.
- `authoring-scope-skill` starts from that Gap.
- A candidate whose name starts with no known Skill Domain or extra Front Door adds a planned Skill Domain to `layers.yaml`, with the `--concern` and `--layer` given, and its Glossary term.

### 11.5 Scope bar

Reject a candidate when any of these is true:

1. No Skill Domain fits, and the candidate does not earn a new one.
2. An existing own skill already covers it.
3. It is tied to one employer, product or private system.
4. It cannot be named with one verb and one deliverable.

**Rejection memory**: the Store keeps the cluster key, the reason and the support at rejection. The candidate stays suppressed until its support doubles. A rejected candidate never leaves the Store.

## 12. The authoring Skill Domain

Source: [Decide the authoring Domain's skills](https://github.com/isakhauge/lucid/issues/17), [ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md).

### 12.1 Skills

The Front Door `authoring` and six Internal Skills. [`taxonomy.yaml`](../taxonomy.yaml) lists the six with their deliverables.

**Propose** is not an authoring skill: it is the intake of the Skill Suggestion pipeline (section 11).

### 12.2 Composition

- `authoring` is the Front Door, and the other six skills are Internal Skills. A user or the agent starts the Front Door, and it Delegates each request to one Internal Skill.
- The Front Door runs one step of the lifecycle per request. It composes the step's result and names the next step as a request the user can make, such as `/lucid:authoring check <name>`. The Internal Skills do not name a next skill. So a human sees each step before the next one, and before any paid Eval.
- An Internal Skill whose input fits another row stops and says so, and the Front Door routes the request again.
- Each skill calls the Harness MCP tools (`lint`, `eval`, `store_import`, `suggest_add`, `standard_rule`) directly. Each MCP tool has a CLI twin (`bun run harness <command>`), which the skills name too.
- Shared procedure goes in a Shared File.
- The Skill Domain is repo-bound because the Harness is repo-only, so it has `export: false` and no Portable Export.

### 12.3 Behavior

- **scope**:
  - Runs the collision check first, against the Situation of every row of each Front Door of the Skill Domain.
  - Chooses the home Front Door, by its concern. When that one has no room for a row, also after trimming, it stops: a reshape opens an extra one first (section 5.1).
  - Checks the room in the skill listing (section 4) before it writes. When the new skill does not fit, it stops with the choices: shorten descriptions, merge or retire a skill, or wait.
  - Writes `skills/<name>/` with the Skill Brief and the evals before any body exists (eval-first). The positive trigger cases and a near-miss case go on the Front Door, and the new skill gets its `direct-request` case (section 8.4).
  - Scopes a new skill as an Internal Skill. Its Skill Brief records the planned routing row. Scope does not add the row to the Front Door, and it does not add the `metadata.requires` entry.
  - Adds the capability to `taxonomy.yaml`, which closes a Gap.
  - A new Skill Domain goes through `harness suggest add`, then `harness suggest accept <id> --concern … --layer …`. That adds a planned entry to `layers.yaml`, the Skill Domain's Glossary term and the planned capability. Its Layer is below the apex, so the apex Skill Domain can suggest the new Front Door. Scope also writes the Front Door's Skill Brief, with no routing table yet.
  - When the capability has Prior Art, it states what the own skill does better.
- **Skill Brief form**:
  - A Skill Brief is a `SKILL.md` with full frontmatter, `metadata.status: scoped` and version 0.1.0.
  - Its body is one line: the deliverable, then, for an Internal Skill, its planned row as `Planned row: <Situation> | <Expect back> | <Next step>.` (`META-006`).
  - The Linter warns on the short body (`BODY-003`) and does not fail it.
  - The form is in the Shared File `shared/references/skill-brief.md`.
- **draft**:
  - Writes the body from the Skill Brief, and adds any new terms to GLOSSARY.md in the same change.
  - Writes the body in the template (section 3.7), with Moves shaped by Task Type and Definition of done from `metadata.deliverable`. For a Front Door, writes the description by FM-006 with the hook from its own Glossary entry.
  - When an Internal Skill goes `active`, it adds the planned row to its Front Door's routing table and the skill to the Front Door's `metadata.requires`.
  - For a main Front Door, it writes the routing table from the planned rows, sets the Skill Domain's `status` in `layers.yaml` to `active`, gives it a `card`, and runs `harness catalog`. An Internal Skill and its Front Door Brief are drafted in one change, the Front Door last.
- **check**:
  - Always runs the free Linter.
  - Review adds: the hook is the one in the Front Door's Glossary entry; `Use when` names every branch but the jobs of an extra Front Door; Definition of done agrees with `metadata.deliverable`; each Principle has its reason; Boundaries name no skill and hand back; no "You are…"; for a rewrite, every invariant of the old body is present and growth is about 1.5× or the old body was too thin.
  - Runs paid Evals only when lint is clean, and only after it shows the cost estimate (`harness eval <name> --estimate`) and the user agrees (local cap: $1).
  - Never edits the skill.
- **refine**:
  - Takes a check report, an Improvement Proposal or the user's feedback as input, or an imported skill with `status: migrating`.
  - Converts a `migrating` skill to an Internal Skill: it sets `user-invocable: false`, writes the Internal Skill description, adds the row to the Front Door and to its `metadata.requires`, and adds the trigger cases. Then it sets the skill to `active` once it is lint-clean.
  - Edits the skill, then runs the Linter and the Evals. It is done when lint is clean and the Verdict does not regress.
  - Adds new terms to GLOSSARY.md, and runs `harness catalog` when a Front Door or a description changes.
  - Never edits the Baseline.
  - Takes a complaint about a skill of Lucid in any repo, and offers to save it as a note in `~/.lucid/mistakes.md` ([ADR 0023](adr/0023-the-user-keeps-notes-of-mistakes.md)). One note changes no skill, unless the user asks for it. A second of the same kind is a pattern: in the Lucid repo, the skill then writes an Eval case with made-up data that the current text must fail, before it changes the text. Its `references/mistakes.md` has the rules.
- **reshape**:
  - Fires on the split and merge triggers (section 4).
  - The union of the old skills' trigger evals must route correctly on the new set.
  - The Front Door's routing table and the `metadata.requires` references update in the same change.
  - The new skills' capabilities are added as `active`. The parents' capabilities stay until the Release marks them retired.
  - Opens an extra Front Door when the conditions of section 5.1 hold and the user agrees. The Internal Skills that move there are renamed after it, and the old ones are deprecated like the parents of a split. The main Front Door gets one row for the new one in place of theirs, and the changelog says that a permission rule for the old command does not cover the new one.
  - Versions carry forward as section 13 describes.
- **retire**:
  - Carries out the lifecycle rules (section 13). If the successor already has a row, it folds the retired skill's Situation into that row; otherwise it points the row to the successor. With `successor: none`, it removes the row.
  - Re-points the Front Door's trigger cases to the successor, or removes them with `successor: none`.
  - Leaves the capability for the Release to mark retired.
- Making a new Skill Domain out of a Front Door, merging or retiring Front Doors, and removing a whole Skill Domain are out of scope for reshape and retire.

### 12.4 Front Door routing

Each row names the Internal Skill to Delegate to, what the Front Door expects back, and the next step it names.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a new idea, or an accepted Skill Suggestion (a Gap) | `lucid:authoring-scope-skill` | a Skill Brief, with its trigger and quality evals | draft the skill's body |
| a Skill Brief (`status: scoped`) that is ready for its body | `lucid:authoring-draft-skill` | the full skill folder, with no lint errors | check the skill |
| a question whether a skill is good | `lucid:authoring-check-skill` | a check report: the Linter findings, the Verdict and the fix order | refine the skill from the report |
| a check report, an Improvement Proposal, feedback or a complaint about a skill, the notes of mistakes (show, change, delete), or an imported skill (`status: migrating`) | `lucid:authoring-refine-skill` | a revised skill whose Verdict does not regress, the reason to leave it as it is, or the notes | check the skill again, if it changed |
| overlap or bloat: a split or merge trigger | `lucid:authoring-reshape-skills` | a new skill set, with the old skills deprecated | check each new skill |
| a skill that is no longer needed | `lucid:authoring-retire-skill` | a deprecated skill with a redirect to its successor, or `successor: none` | check the successor, if there is one |

A request that fits no row is handled as section 5.1 says.

**Dogfooding**: Authoring Skills get no exemption from the Linter or Evals.

## 13. Lifecycle: versions, releases, retirement

Source: [Decide the skill lifecycle policy](https://github.com/isakhauge/lucid/issues/20), [ADR 0005](adr/0005-per-skill-semver-without-per-skill-pinning.md).

### 13.1 Versions

- Each skill carries `metadata.version` (SemVer), even though users install the whole plugin.
- The plugin has its own SemVer, bumped by the largest skill bump in a Release. A new or removed skill makes it at least MINOR.
- Below 1.0.0, a MAJOR-class change bumps MINOR, for the plugin and for each skill (SemVer item 4).
- A Skill Domain's Portable Export takes the plugin version.
- Git tags exist only for the plugin (`v0.2.0`).

| Bump | When |
|---|---|
| MAJOR | the deliverable, name, invocation mode, a required input or the Output Register changes |
| MINOR | a new capability within the same deliverable, a new reference or script, or wider triggers |
| PATCH | wording, compression, description tuning that keeps the triggers, or a fix |

The Harness reads the diff (frontmatter and file changes) and the Conventional Commit type, and sets the minimum bump. A human may raise the bump, never lower it.

The invocation mode is set by `disable-model-invocation` and `user-invocable`, so turning a skill into a Front Door or an Internal Skill is a MAJOR bump. The Release that brings in Front Door Delegation ([ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md)) and the `ask` and `inventory` Skill Domains changes every skill's invocation mode. That is a MAJOR-class change, and every skill is below 1.0.0, so each changed skill bumps MINOR (for example 0.1.0 → 0.2.0), and the plugin goes from 0.4.0 to 0.5.0.

**Commits**: Conventional Commits, with the skill name as scope (for example `feat(authoring-draft-skill): …`).

**First versions**: a skill starts at 0.1.0. A change never takes it to 1.0.0 on its own: it reaches 1.0.0 only in the first Release after its Evals pass and its first Baseline is recorded. When it has Prior Art, it must also not lose the head-to-head Eval.

### 13.2 Releases

1. `harness release` opens a Release PR. It computes the bumps, then writes `metadata.version` in every changed `SKILL.md`, the version in `plugin.json` and `marketplace.json`, and a new `CHANGELOG.md` section.
2. The same PR re-records the judged Baseline of each skill in the Release whose Verdict is "no regression". It also records the first judged Baseline of a skill whose Verdict is "no baseline" when every case of its report passed, even if the skill has not changed since the last Release. A skill with a failed case gets none.
3. A confirmed regression blocks the Release PR. It stays blocked until the skill is refined, or until a human writes an override reason into `CHANGELOG.md`.
4. A skill with status `scoped` or `migrating` does not ship in a Release.
5. Merging the PR tags the plugin and publishes one GitHub Release, which copies the changelog section and attaches no files.

**Running it**: `harness release --dry-run` prints the plan, its blocks and the new changelog section, and changes nothing. `harness release` needs a clean working tree. It writes the Release on a `release/vX.Y.Z` branch, lints it, commits `release: vX.Y.Z`, pushes and opens the PR. When a step fails, it goes back to the branch or commit it started from and deletes its own branch, so the checkout is as it was. If only `gh pr create` fails, the branch stays on `origin`.

- `--report <file>` reads an Eval report. Its Verdicts decide which judged Baselines are re-recorded and which regressions block. A partial report, in which the cost cap stopped the run or a chosen case did not run, is refused, and so is a report of one kind of case only (`--kind`), or one in which a run of the skill arm failed to start.
- `--raise <skill>=<level>` raises one skill's bump.
- The override line for a confirmed regression is `- Override <skill>: <reason>`, under `## Unreleased`. The Release moves the `## Unreleased` lines into the new section's What changed part, the overrides after the notes.
- A Release needs at least one note for users under `## Unreleased`. An override line alone is no note.
- A Front Door that routes to a removed skill drops the route, which is a PATCH bump.
- When `layers.yaml` or the look of the map has changed since the last Release, run `bun run pictures` first and commit the result. It retakes the README's two pictures of the skill map, and needs Chrome or Chromium. It writes nothing and names the problem unless every Skill Domain is in the picture on its Layer.
- The npm package `lucid-skills` holds the plugin without its Evals and tests. `release.yml` puts each version tag on npm: the tag that the same run made, or a `v*.*.*` tag pushed by hand. Its `build` job checks out the tag, stops when `plugin.json` has another version, and does nothing more when npm has the version already. Otherwise it runs the type check, the Linter and the tests, and packs the package. These steps stand in `.github/actions/build-package`, and `.github/workflows/package.yml` runs the same action on every PR, so a PR shows what would stop a Release. The `publish` job of `release.yml` gives that package to npm. Only `publish` may ask for an npm identity, and it runs no code of the repo. Every action in these files is pinned to a commit, and Bun and Node to a version. When npm lacks a version that has its GitHub Release, run the workflow again. No token is stored: npm trusts `release.yml` by its file name (Trusted Publishing), so a new name for the file needs a new trust on npm.
- `bun run npm:build` makes the package in `dist/npm/`, with a `package.json` from `plugin.json` and a README whose links point to the tag `v<version>`. When something is missing, it names it and writes nothing. `npm pack --dry-run ./dist/npm` shows what would be published.
- The first Release has no tag to compare with: it keeps every version as it is.
- `.github/workflows/release.yml` runs when a push to `main` changes `plugin.json` or `CHANGELOG.md`. A first Release keeps its version, so it changes only `CHANGELOG.md`. If the version has no GitHub Release, its `release` job tags the commit that changed the version, or for a first Release the one that added its section to `CHANGELOG.md`. It leaves a tag that exists, and publishes the GitHub Release. So a run that failed halfway can be run again, also by a later merge, and a run after a complete Release changes nothing.

**Linter**: a rule fails any version mismatch across `SKILL.md`, `plugin.json`, `marketplace.json` and `CHANGELOG.md`.

**Changelog**: one root `CHANGELOG.md`, with one section per Release. A section opens with What changed: the notes, which say what is different for a user. The Skill versions part follows, with old → new version and the reason for each skill, then the Standard part. A line calls a major change below 1.0.0 "breaking", because it bumps MINOR there. The skill folder layout stays closed.

### 13.3 Status

| Status | Meaning |
|---|---|
| `scoped` | a Skill Brief: the body holds only the deliverable |
| `migrating` | an imported skill with a full body that is not yet lint-clean |
| `active` | shipped and lint-clean |
| `deprecated` | still shipped with a `metadata.successor`; removed in the next Release |

### 13.4 Retirement

1. **Deprecate**: the description becomes a quoted YAML value with the redirect in front, `description: "Deprecated: use lucid:<successor>. <old description>"` (or "Deprecated: no successor."). The old description keeps its closing sentence from `FM-009`. The Front Door routes to the successor. A skill that moves to another Skill Domain skips this step, because DL-001 forbids the redirect: its folder moves at once, and step 3 records it.
2. **Remove**: after one plugin Release, the next Release PR deletes the skill's folder.
3. **Keep a record**: the Taxonomy capability keeps a `retired` entry with its successor, or `none`, and the Front Door drops the skill.

**Triggers**: an unused Finding, through `authoring-retire-skill`; a reshape, which deprecates its parent skills; or a human, by hand. A human always merges, and a Finding never retires a skill on its own.

**Reshape versions**:

- Each new skill from a split or merge starts at the highest parent version with a breaking bump. Below 1.0.0 that is MINOR (0.3.1 → 0.4.0); from 1.0.0 up it is MAJOR (1.4.2 → 2.0.0).
- The parent skills become `deprecated`, with their `successor` set.
- `CHANGELOG.md` records the lineage.

## 14. Migration, imports and privacy

Source: [Decide the migration path for existing and imported skills](https://github.com/isakhauge/lucid/issues/23).

- **`example-skill`**: deleted in the first Harness PR. Its role as a template passes to `authoring-scope-skill` and to the Standard's generated examples.
- **The user's own skills**: `harness import <path>` copies the folder in with `metadata.status: migrating` at 0.1.0. `authoring-refine-skill` brings it to the Standard and sets it to `active`.
  - `--name <name>` renames the skill. The first word of the name is its Front Door, which gives the Skill Domain, so there is no flag for either. Other frontmatter keys and `metadata` values are kept, as strings, for the refine step to sort out.
  - Dot folders such as `.git` are not copied. A binary file is refused, because the privacy rules cannot read it.
  - `--dry-run` runs every check and copies nothing.
- **Outside skills**: their text is never copied. `authoring-scope-skill` starts from the Gap and links the outside skill as Prior Art.
- **Grace**: there is no allowlist file.
  - A `migrating` skill gets warnings, not errors, for body and size rules. Frontmatter, naming and privacy rules stay errors.
  - The only other grace is the warn-first rollout of new rules (section 7).
- **Credit**:
  - Since no outside text is copied, no license notice is needed. The Prior Art URL in `taxonomy.yaml` is the credit.
  - An imported skill of the user's own needs no credit.
- **Privacy rule**: a Linter error in every status.
  - **Locally**, it checks every file against a denylist in `~/.lucid/harness/denylist.txt` (one term per line; `LUCID_HARNESS_DENYLIST` overrides the path, and must name a file that exists). `LUCID_HARNESS_HOME` does not change where the denylist is looked for. `harness lint` says how many terms it checked, or that there is no denylist and the rule did not run. That file is never committed, so the names it guards never appear in the repo. A finding cites the denylist line, never the term.
  - **On import**, `harness import` runs the rule before it copies anything, and refuses any hit.
  - **In CI**, the rule runs a committed generic pattern set only (email addresses, internal hostnames). Placeholder domains (`example.com`) and GitHub no-reply addresses are allowed. Locally, the generic set runs too.

## 15. Bootstrap order

These steps are decided in [Decide the authoring Domain's skills](https://github.com/isakhauge/lucid/issues/17). They are done, and this list is kept as a record:

1. Build the Linter and its rule registry with fixtures (section 8.3).
2. Write `authoring-scope-skill` and `authoring-draft-skill` by hand against the Standard.
3. Build `authoring-check-skill`.
4. Use scope and draft to rebuild scope and draft themselves.
5. Use scope and draft to write `authoring-refine-skill`, `authoring-reshape-skills`, `authoring-retire-skill` and the `authoring` Front Door.
6. Activate the `language` Skill Domain next (section 5.4).

The first Harness PR also deletes `example-skill`.

## 16. Open details for the build

None is open. The areas of the Standard were the last one: they follow the rule id prefixes in the registry, and [standard/README.md](../standard/README.md) lists them.

## 17. Sources

**Decision tickets**: all are closed, and each resolution comment holds the full detail.

- [Decide skill anatomy and frontmatter rules](https://github.com/isakhauge/lucid/issues/9)
- [Decide size, atomicity and reuse rules](https://github.com/isakhauge/lucid/issues/10)
- [Decide naming grammar and domain taxonomy](https://github.com/isakhauge/lucid/issues/11)
- [Decide the language and style rules](https://github.com/isakhauge/lucid/issues/12)
- [Decide harness architecture](https://github.com/isakhauge/lucid/issues/13)
- [Decide Store schema and data capture](https://github.com/isakhauge/lucid/issues/14)
- [Decide the authoring Domain's skills](https://github.com/isakhauge/lucid/issues/17)
- [Decide the Improvement Loop](https://github.com/isakhauge/lucid/issues/18)
- [Decide the Skill Suggestion pipeline](https://github.com/isakhauge/lucid/issues/19)
- [Decide the skill lifecycle policy](https://github.com/isakhauge/lucid/issues/20)
- [Decide the seed capabilities of the planned Domains](https://github.com/isakhauge/lucid/issues/21)
- [Decide the Skill Standard document form](https://github.com/isakhauge/lucid/issues/22)
- [Decide the migration path for existing and imported skills](https://github.com/isakhauge/lucid/issues/23)

**ADRs**: [0001](adr/0001-source-skills-with-portable-export.md), [0002](adr/0002-domain-is-the-export-unit.md), [0003](adr/0003-repo-only-harness-wrapping-plugin-eval.md), [0004](adr/0004-content-free-store-fed-by-transcript-import.md), [0005](adr/0005-per-skill-semver-without-per-skill-pinning.md), [0006](adr/0006-plugin-lives-in-a-subfolder.md), [0007](adr/0007-front-doors-delegate-to-internal-skills.md), [0008](adr/0008-domain-layering.md).

**Research**: the findings are on `research/*` branches, which are never merged. Start with the [research synthesis](https://github.com/isakhauge/lucid/blob/research/deep-dive-synthesis/docs/research/deep-dive-synthesis.md), which ranks the ideas and routes them to the tickets above.
