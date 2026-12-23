# Plugin spec

This is the buildable spec for the `lucid` Plugin. It covers the Skill Standard, the Harness, the Store, the Improvement Loop, the Skill Suggestion pipeline, the Authoring Skills and the skill lifecycle.

It puts the resolved decision tickets from the map [Map: gold-standard skill set: standard, harness, improvement loop](https://github.com/isakhauge/lucid/issues/1) into one document. Each section links its source ticket. When this document and a ticket disagree, the ticket wins; correct this document to match it. Terms are used as [GLOSSARY.md](../GLOSSARY.md) defines them. Decisions that are hard to reverse have ADRs in [docs/adr/](adr/).

Building is a separate effort. This document describes the target, and section 15 gives the bootstrap order.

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
- **One Front Door per Skill Domain.** Users see only Front Doors. A Front Door Delegates the work to the Internal Skills of its own Skill Domain, or to Front Doors of lower Layers ([ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md)).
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
layers.yaml              the Layer Registry: Skill Domains, Layers, concerns (copied to plugins/lucid/)
taxonomy.yaml            the Taxonomy: capabilities and the closed verb list
CHANGELOG.md             one section per Release
README.md                what Lucid is, how to install it, the layout
standard/                the Skill Standard (section 7)
shared/                  Shared Files, vendored into skills by the Harness
harness/                 Bun package: core library, CLI, MCP stdio server, config.json
docs/adr/                ADRs
docs/spec.md             this document
dist/portable/<sd>/      Portable Export output (gitignored)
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

All Plugin data lives in `metadata`, as a closed key set. An unknown key is a Linter error. There is no `domain` key: a skill's Skill Domain is the prefix of its name (section 5.2). Every value is a string, because the open standard defines `metadata` as a map from strings to strings.

| Key | Required | Value | Source |
|---|---|---|---|
| `task-type` | yes | `sequential` \| `mixed` \| `judgment` | [#12](https://github.com/isakhauge/lucid/issues/12) |
| `deliverable` | yes | one line naming the skill's one deliverable | [#17](https://github.com/isakhauge/lucid/issues/17) |
| `version` | yes | SemVer | [#20](https://github.com/isakhauge/lucid/issues/20) |
| `status` | yes | `scoped` \| `migrating` \| `active` \| `deprecated` | [#20](https://github.com/isakhauge/lucid/issues/20), [#23](https://github.com/isakhauge/lucid/issues/23) |
| `successor` | when `deprecated` | a skill name, or `none` | [#20](https://github.com/isakhauge/lucid/issues/20) |
| `requires` | when the body References another skill | space-separated Qualified Names (`lucid:<name>`) | [#10](https://github.com/isakhauge/lucid/issues/10) |
| `purpose` | no, until every Internal Skill is classified | `capability` \| `preference` | [#105](https://github.com/isakhauge/lucid/issues/105) |

### 3.4 `name`

- The strictest intersection of the three Anthropic sources: 1–64 characters, `^[a-z0-9]+(-[a-z0-9]+)*$`, no `claude` or `anthropic` substring, no `<` or `>`.
- It equals the folder name.
- It follows the naming grammar in section 5.2.

### 3.5 `description`

Every description is one line, in the third person. Its form depends on the kind of skill:

- **Front Door** (FM-006, FM-010, FM-011, [ADR 0016](adr/0016-front-door-descriptions-open-with-an-identity-hook.md)):
  1. The Skill Domain's Identity Hook, then a definition of intent in terms of art.
  2. `Use when …`, within the first 300 characters, naming every branch of the Skill Domain.
  3. `Not for …, see lucid:<sibling>.`, only when the collision rule (section 8.9) flags a sibling.

  About 240 characters on average, and a warning above 300.
- **Internal Skill** (FM-009): a verb-first what-clause, then `Internal to lucid:<sd>.`, where `<sd>` is its Skill Domain. It has no `Use when …` clause and claims no trigger: its Front Door carries them.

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

- A **Front Door** can be started by a user (`/lucid:<sd>`) and by the agent. It sets none of `disable-model-invocation: true`, `user-invocable: false` or `context: fork` (FD-002).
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

Source: [Decide naming grammar and domain taxonomy](https://github.com/isakhauge/lucid/issues/11), [Decide size, atomicity and reuse rules](https://github.com/isakhauge/lucid/issues/10), [Decide the seed capabilities of the planned Domains](https://github.com/isakhauge/lucid/issues/21), [ADR 0007](adr/0007-front-doors-delegate-to-internal-skills.md), [ADR 0008](adr/0008-domain-layering.md).

### 5.1 Skill Domains, Front Doors and Internal Skills

- Every skill belongs to exactly one Skill Domain: the one its name starts with.
- A Skill Domain id is one lowercase word, at most 12 letters. Every Skill Domain id is also a Glossary term.
- Every Skill Domain that is not planned or retired has exactly one Front Door, named with the bare Skill Domain id (for example `/lucid:authoring`) (FD-001). Every other skill of the Skill Domain is an Internal Skill.
- A Front Door:
  - routes each request to the Internal Skills of its own Skill Domain, or Delegates to Front Doors of lower Layers, through the Skill tool by Qualified Name;
  - states, for each route, what it expects back, and composes the result for the user;
  - when a request fits no row, says so in one line, and the agent then handles it with the Front Door whose description fits, or without a skill. It names no Front Door in its body, so the Layer rule holds. Two stops stay: a request that deletes something is not acted on, and the reply names the command that fits; a request from another skill goes back to that skill;
  - does no domain work itself, and its body stays under 1,200 tokens.
- An Internal Skill is reached only when a skill of its own Skill Domain Delegates to it (INT-002). One that nothing Delegates to is retired.
- **Boundary rule**: when the output is knowledge, the skill goes in `inquiry`. Decisions go in `planning`, insight goes in `thinking`, and words and their meaning go in `language`. Code, and findings about a diff or a structure, go in `building`. All git work goes in `git`, and work on Tickets and issues in `tracking`. Skills about skills go in `authoring`. A view of a set of skills from the outside goes in `inventory`, and suggesting which Front Doors fit a request goes in `ask`. Work on the Missions themselves, and on a session's state, goes in `workspace`.

### 5.2 Naming grammar

- A name is `<sd>-<verb>-<object>`, imperative (for example `authoring-draft-skill`), where `<sd>` is the Skill Domain id. The only exception is the Front Door, which is the bare Skill Domain id.
- Skill folders stay flat: `skills/<name>/`.
- The verb comes from the closed verb list. The Linter checks that the prefix is a Skill Domain in `layers.yaml` (REG-003), and that the name's verb equals the description's main verb.
- Objects use Glossary terms where one exists.

### 5.3 Layer Registry, Domain Layering and Taxonomy

**Layer Registry**: `layers.yaml` sits at the repo root. It is the single source of Skill Domains. Each entry holds:

- `id`: the Skill Domain id;
- `layer`: an integer, 0 or higher;
- `concern`: one sentence;
- `status`: `planned` | `active` | `retired`;
- `export`: optional, `false` for Skill Domains with no Portable Export.

Layer 0 is the foundation and the highest Layer is the apex. A higher Layer is more abstract and orchestrating. A new orchestrating Skill Domain takes the next integer, so nothing else is renumbered. Layers need not be contiguous.

| Layer | Skill Domain | Concern |
|---|---|---|
| 7 | `ask` | knowing every Front Door and suggesting which ones fit a request |
| 6 | `dream` | drawing out what a user cares about and ending in one chosen goal, saved in a Mission ([ADR 0013](adr/0013-expedition-and-dream-are-two-skill-domains.md)) |
| 5 | `expedition` | pursuing a goal over several legs, offering the next question after each ([ADR 0013](adr/0013-expedition-and-dream-are-two-skill-domains.md)) |
| 5 | `inventory` | looking at a set of skills from the outside, what it holds and how its parts link |
| 5 | `authoring` | the skill lifecycle, skills about skills |
| 5 | `building` | writing and reviewing code in the user's project ([ADR 0009](adr/0009-building-writes-code.md)) |
| 4 | `planning` | turning goals into decisions, maps, tickets and ADRs |
| 3 | `thinking` | reasoning tools applied to any problem |
| 2 | `inquiry` | finding knowledge by asking or searching |
| 2 | `tracking` | keeping track of pieces of work, as Tickets in files or as issues in a tracker, from filing to closing |
| 1 | `workspace` | the saved state of work: resuming a Mission, saving its results and clearing it |
| 0 | `language` | words, their meaning and their wording |
| 0 | `git` | all git work, such as commits, branches, worktrees, merges, history and pull requests ([ADR 0010](adr/0010-git-does-all-git-work.md)) |

**Domain Layering** applies the dependency rule to every `lucid:<name>` a skill names:

- A skill never References or Delegates to an Internal Skill of another Skill Domain. Work in another Skill Domain enters through its Front Door (DL-001).
- A skill References or Delegates to another Skill Domain only when that Skill Domain's Layer is lower than its own (DL-002). With no same-Layer or upward link, no cycle can form.
- A skill names another skill of the Plugin by its Qualified Name, never by the bare name (DL-003).
- Only the `git` Skill Domain gives git commands; every other skill Delegates to `lucid:git` (DL-004).

When one Skill Domain needs another on the same Layer, one of them moves to a different Layer. `ask` sits at the top so that it can suggest every Front Door, and nothing can Delegate to it.

**Taxonomy**: `taxonomy.yaml` sits at the repo root too. It holds:

- **Capabilities**, keyed by Skill Domain id: name, a one-line deliverable, and status (`planned` while it is a Gap, `active` once a skill covers it, or `retired` with its `successor`). A capability may also carry `prior-art: <public URL>`.
- **The closed verb list**: for each verb, a one-line meaning and the synonyms banned in skill names. Banned synonyms apply only to the verb of a skill name, so words like "lint" stay valid in prose, and a banned word may be an object (`planning-grill-plan`).

Neither `layers.yaml` nor `taxonomy.yaml` repeats a field of the other. A planned capability that no skill covers is a Gap. Adding a verb needs an edit to the list.

### 5.4 Skill Domains and seed capabilities

| Skill Domain | Status | Capabilities |
|---|---|---|
| `ask` | active | `ask-suggest-skills` |
| `inventory` | active, `export: false` | `inventory-map-skills` |
| `authoring` | active, `export: false` | scope, draft, check, refine, reshape, retire (section 12) |
| `building` | active | `building-implement-change`, `building-cover-code`, `building-deliver-tickets`, `building-prototype-design`, `building-inspect-changes`, `building-survey-architecture` |
| `planning` | active | `planning-grill-plan`, `planning-chart-map`, `planning-resolve-ticket`, `planning-slice-plan`, `planning-record-decision`, `planning-weigh-options` |
| `thinking` | active | `thinking-critique-idea`, `thinking-premortem-plan`, `thinking-decompose-problem` |
| `inquiry` | active | `inquiry-research-question`, `inquiry-research-field`, `inquiry-explore-codebase`, `inquiry-diagnose-bug`, `inquiry-extract-concepts`, `inquiry-elicit-concepts`, `inquiry-elicit-answers` |
| `git` | active | `git-commit-changes`, `git-open-pull-request`, `git-arrange-checkouts`, `git-merge-branches`, `git-trace-history`, `git-locate-root` |
| `language` | active | `language-define-term`, `language-compress-prose`, `language-simplify-prose`, `language-explain-concept`, `language-name-concept` |
| `expedition` | active | `expedition-pursue-goal` |
| `dream` | active | `dream-elicit-goal` |
| `tracking` | active | `tracking-file-tickets`, `tracking-list-tickets`, `tracking-move-ticket` |
| `workspace` | active | `workspace-resume-work`, `workspace-save-result`, `workspace-clear-files` |
| `handoff` | active | `handoff-pack-session`, `handoff-resume-session`, `handoff-clear-files` |

`language` went active first because the `authoring` skills and the Improvement Loop rely on define-term and compress-prose.

- **`ask`**: its Front Door Delegates to `ask-suggest-skills`, which names the Front Doors that fit a request, each with why and how to start it. It suggests and does not Delegate to them. When the user wants the task done, it says that it only suggests, and still gives the command that does it. The agent's skill listing can drop rarely used descriptions when it runs over budget, so `ask-suggest-skills` reads its own catalog, `references/front-doors.md`. `harness catalog` generates that file and the skill's `metadata.requires` from every active Front Door but ask's own, and FD-003 fails a stale or hand-edited copy.
- **`expedition`**: its Front Door Delegates to `expedition-pursue-goal`, which works one leg: it names rival answers before it looks, has `lucid:inquiry` research the question, and logs what it found and what nothing explains. It then offers candidates for the next question from a gap, a conflict, a surprise, an old thread and one taken by lot, recommends one, and the user picks. The log is append-only and names why each rejected candidate lost. Each leg starts from the log, a candidate too near an explored question is dropped, a thread with two legs without a new finding is not recommended again as it stands, and the closing report covers every thread.
- **`dream`**: its Front Door Delegates to `dream-elicit-goal`, for a user who has no goal yet. It asks what the user cares about, then writes four goals, from modest to wildly ambitious, each with the conditions that would have to be true. The user picks one, and it recommends none. It checks nothing in sources: it saves the picked goal, the rejected goals and the conditions in a Mission through `lucid:workspace`, and ends with an offer to start an expedition from that goal. It starts none itself.
- **`inventory`**: its Front Door Delegates to `inventory-map-skills`, which opens a local page that maps Lucid's skills, their scripts and MCP servers, and the links between them. It always maps the Plugin it is part of and takes no arguments. The map opens as an overview, which can be read without zooming: one band per Layer, the highest on top, with a card per Front Door and arrows between Skill Domains. Zooming in, or picking a skill, shows every skill, script and server. A Front Door is shown as the command that starts it. The map marks in red every link that breaks the Layer rule ([ADR 0008](adr/0008-domain-layering.md)). The Layers come from `plugins/lucid/layers.yaml`, a copy of `layers.yaml` that ships with the Plugin; a test fails when the two differ. It reads and never changes. It needs a local Bun server, so it has `export: false`.
- **`workspace`**: owns the saved state of all work ([ADR 0011](adr/0011-each-concern-has-one-owner.md)). Every skill that resumes or saves a Workflow File Delegates to `lucid:workspace`, which asks `lucid:git` for the repo and branch that a Mission records. When a Mission opens or a repo joins it, `workspace-save-result` saves first, and then asks once whether the work gets a worktree. `lucid:git` makes it inside the Mission, and `mission.md` names it. `workspace-clear-files` lists the saved Missions, asks the user to confirm, and deletes only the ones they chose. It refuses the whole request while a checkout in a chosen Mission holds uncommitted or unmerged work, names the git-ignored files that cannot plainly be rebuilt before it asks, and has `lucid:git` remove the worktrees before it deletes the folder.
- **`handoff`**: carries one session's work to another ([ADR 0018](adr/0018-handoffs-have-their-own-skill-domain.md)). Without further words, its Front Door writes a handoff in a session that has done work, and offers the saved ones in a session that has not. `handoff-pack-session` writes one file in `~/.lucid/handoffs/`. It copies in what a reader elsewhere cannot open, such as the Mission, and takes the changed files and the last check from git, files and command output, not from memory. `handoff-resume-session` lists the saved handoffs, those of the current repo first and the newest first, and the user picks. It checks the picked one against the project as it stands, marks it `taken`, and starts nothing before the user says so. `handoff-clear-files` deletes the saved handoffs that the user confirms, by full path.
- **`building`**: the only Skill Domain that changes the code of the user's project. `building-deliver-tickets` has `lucid:git` create branches, commits and worktrees, these in the tickets' Mission, after the user agrees, and never has it push unasked. Its Front Door is meant for work the size of a Ticket: a small edit that a user asks for in plain words may skip it, and `/lucid:building` still takes one of any size. `building-deliver-tickets` Delegates each Ticket to `building-implement-change` and the final review to `building-inspect-changes`. `building-implement-change` saves its progress to the Ticket after each proven step, so that a new session can go on from the file alone. It closes a Ticket that it builds alone. In a set, it leaves the Ticket claimed, and `building-deliver-tickets` closes it once its change is on the integration branch and passes the checks. Only one of the two writes to a Ticket at a time. `building-inspect-changes` and `building-survey-architecture` change no code. `building-cover-code` adds tests and fixes no bug it finds. `building-survey-architecture` also asks `lucid:git` which files in different module folders change together. A pair with no import between them is a place to look, and no proof of bad design.
- **`tracking`**: owns every Ticket, in a file or in an issue tracker ([ADR 0011](adr/0011-each-concern-has-one-owner.md)). `planning` decides what the Tickets are, and `building` builds them; both have `lucid:tracking` file, list, claim and close them. `tracking-file-tickets` asks before it creates an issue. A claim records when and where the work goes on, and `tracking-move-ticket` then compares the Ticket with the code, the plan and the Tickets closed since. A claim with no sign for 12 hours is quiet: `tracking-list-tickets` flags it, and only the user can say that its session is gone.
- **`git`**: does all git work of the Plugin ([ADR 0010](adr/0010-git-does-all-git-work.md)). Every other skill Delegates to `lucid:git` and gives no git command itself (DL-004). `git-commit-changes`, `git-arrange-checkouts` and `git-merge-branches` push nothing. `git-arrange-checkouts` names the git-ignored files in a worktree that cannot plainly be rebuilt, such as `.env`, and asks before it removes the worktree, because git deletes them without a warning. `git-open-pull-request` pushes one branch and never forces it unasked, and `git-trace-history` and `git-locate-root` change nothing.

**Workflow Files**: `planning-grill-plan`, `inquiry-research-question`, `inquiry-research-field`, `inquiry-explore-codebase`, `inquiry-diagnose-bug`, `inquiry-extract-concepts`, `inquiry-elicit-concepts`, `inquiry-elicit-answers`, `expedition-pursue-goal`, `dream-elicit-goal`, `planning-chart-map`, `planning-resolve-ticket`, `planning-slice-plan`, `building-prototype-design`, `building-inspect-changes` and `building-survey-architecture` save their result in a Mission, `~/.lucid/missions/<goal>/`, and resume from it, through `lucid:workspace` ([ADR 0012](adr/0012-missions-hold-all-saved-work.md)). The user can name another home, in the request or in `CLAUDE.md`. That is how Evals use one inside their working folder, because they cannot check a file outside it, and a run does not see the caller's environment variables. The Shared File `shared/references/workflow-files.md` sets the file names, the opening lines, and how a file changes: only the opening lines are replaced, and every entry below them stays, and `workspace-resume-work` and `workspace-save-result` hold the rules. Each Ticket is a file of its own, in `tickets/` or `decisions/`, and `shared/references/ticket-files.md` sets its form. `tracking-move-ticket` claims it for a session: `mkdir` of a `.claim` folder, which only one session can win. `tracking-file-tickets` has `lucid:workspace` record the Tickets it files there, which opens the Mission if it has no `mission.md`. Closing a Ticket changes only its own file, so that parallel sessions do not all edit `mission.md`. While Tickets are open, the `next` of `mission.md` therefore names none, and `workspace-resume-work` works out the next step from `tickets/` and `decisions/`. Without a goal or a topic, it takes the one open Mission, or offers all of them, those of the current repo first. An issue tracker has no such lock: its assignee is the claim, and one comment that is edited holds the progress. `mission.md` holds the goal, the repos with their branches and a log. The home lies outside every repo, and the worktrees of a Mission lie inside its folder, so a resuming agent finds both in one place. `planning-slice-plan` decides for each ticket whether it is built in the current checkout or in its own worktree, and creates none. `workspace-clear-files` deletes no branch, and no worktree outside the Mission it clears. `planning-grill-plan` saves after every round: each decision with its date, its reason and the options that lost, so that a grilling can stop anywhere and nothing is asked twice. It asks a question only when two plausible answers would lead to different work, and saves the rest as assumptions that the user can correct. `building-implement-change` follows the same rule for small gaps and for its seams. The other skills answer in the reply, and permanent files such as ADRs stay in their own place.

**Questions to the user**: a skill that needs an answer from the user follows the Shared File `shared/references/questions.md`. It asks in the platform's question dialog, with the recommended option first, what follows from each option, and enough context to answer from the dialog alone. Without a dialog, it asks in plain text in the same form. A new skill that asks gets the Shared File too. `inquiry-elicit-concepts` is the named exception: its open questions stay in plain text, because options would suggest an answer. Evals run without a dialog, so they only show the plain text.

**Domain documents**: the skills that plan, build or read code follow the Shared File `shared/references/domain-docs.md`. They read the project's Glossary and the ADRs of the area first, use the Glossary's terms, and say when a result goes against an ADR. `planning-grill-plan` and `planning-resolve-ticket` offer to keep what outlives the plan, as an ADR or a Glossary entry.

Deliverables of the capabilities:

| Capability | Deliverable |
|---|---|
| implement-change | one working change, with tests that failed before it and pass after it |
| cover-code | tests for code that already works, each shown to fail when that code breaks, with no behavior changed |
| commit-changes | git commits that each have one purpose, with a message that explains the reason |
| open-pull-request | a pull request whose text says what changed, why, and how it was checked |
| file-tickets | Tickets that can each be worked on alone, in files or in an issue tracker, with no duplicate of an open one |
| list-tickets | the Tickets of one piece of work with their state, and the ones that are ready, in order |
| move-ticket | one Ticket in its next state, claimed, released, updated or closed, with the reason or the result written on it |
| locate-root | the full path of the one folder that all worktrees of a repo share, or of the working folder when there is no repo |
| trace-history | facts about a repo from its status, its diffs and its history, each with the command or commit behind it, and nothing changed |
| arrange-checkouts | the branches and worktrees that the work needs, made or removed with no work lost |
| merge-branches | one branch that holds the work of another, with every conflict settled by what both sides intend |
| deliver-tickets | one integration branch with every ticket built, checked and reviewed |
| prototype-design | a throwaway prototype that answers one design question, with the verdict |
| inspect-changes | two separate lists of findings on a diff, one against the standards and one against the spec |
| survey-architecture | ranked candidates to restructure, each with its evidence, and no code changed |
| resolve-ticket | one decision ticket closed with its answer, and the map updated |
| elicit-answers | a questionnaire for a person outside the session, ready to send |
| pack-session | one saved handoff file that lets a new session or person go on with the work |
| resume-session | one saved handoff that the user picked, checked against the project as it stands, with the next step |
| clear-files (`handoff`) | a home of handoffs without the ones the user chose to clear |
| resume-work | the saved files of one Mission, read and checked, with where the work goes on, or the name of a new one |
| save-result | one Workflow File that holds a result in full, in a form that a later session can go on from |
| clear-files | a home of Missions without the ones the user chose to clear |
| suggest-skills | the Front Doors that fit a request, each with why and how to start it |
| pursue-goal | the saved log of one leg toward a goal, and candidates for the next question with one recommended |
| elicit-goal | one goal that the user picked, saved in a Mission with the rejected goals and the conditions for each |
| map-skills | a local page that maps Lucid's skills, their scripts and MCP servers, and the links between them |
| grill-plan | an interview of a person, one question round at a time, until the plan is a shared understanding |
| research-question | findings from high-trust primary sources, with citations |
| research-field | a map of a research field, and findings from the sources picked from it |
| explore-codebase | a map of how an area of code works (symbols, call paths, data flow) |
| diagnose-bug | a root cause with evidence, and no fix |
| extract-concepts | a list of the concepts that existing material holds, each with its evidence |
| elicit-concepts | a list of the concepts a person uses in their domain, which they confirmed |
| chart-map | a map of decision tickets toward a destination, with fog |
| slice-plan | tickets that can each be verified on their own |
| record-decision | an ADR for a trade-off that is hard to reverse |
| weigh-options | options compared against stated criteria, ending in one recommendation |
| define-term | a settled Glossary entry with `_Avoid_` aliases and flagged conflicts |
| compress-prose | denser text with no fact lost |
| simplify-prose | existing text rewritten for second-language readers, with its meaning kept |
| name-concept | candidate names, checked against the Glossary |
| critique-idea | the weakest points, hidden assumptions and the strongest counter-argument |
| premortem-plan | the likely causes of failure, worked back from an assumed failure |
| decompose-problem | first principles and the smallest independent parts |
| explain-concept | an explanation in the order a newcomer needs it, with each term defined before use |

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

| Verb | Meaning | Banned in names |
|---|---|---|
| scope | fix what a skill does and how it is tested | plan, spec |
| draft | write a skill body from a Skill Brief | write, create |
| check | measure a skill against the Standard | lint, test, validate |
| refine | improve a skill without changing its deliverable | fix, tune, optimize |
| reshape | change skill boundaries | refactor, restructure |
| retire | take a skill out of use | deprecate, delete, remove |
| grill | interview a person until shared understanding | quiz, interrogate |
| research | answer a question from primary sources | investigate, study |
| explore | map how existing code works | scan, browse |
| diagnose | find a root cause with evidence | debug, troubleshoot |
| extract | find what existing material holds and list it with evidence | mine, harvest |
| elicit | draw out what a person knows by asking | interview, probe |
| chart | lay out the decisions between here and a destination | roadmap |
| slice | split work into units that verify on their own | split, break |
| record | write down a decision that was made | log, document |
| weigh | compare options to reach one recommendation | compare, evaluate |
| define | settle a term's meaning | gloss |
| compress | raise density without losing facts | shorten, condense |
| simplify | make text easy for second-language readers | dumb, plainify |
| name | propose names for a concept | label, title |
| critique | find weaknesses in an idea | review, roast |
| premortem | find failure causes by assuming failure | stress, doom |
| decompose | break a problem into first principles and parts | breakdown, analyze |
| explain | build understanding of a concept for a newcomer | teach, describe |
| map | show what a set of skills holds and how its parts link | draw, visualize |
| suggest | name the Front Doors that fit a request | recommend |
| pursue | work one leg toward a goal and offer the next question | chase, follow |
| clear | delete the saved Missions or handoffs a person chose | clean, wipe |
| resolve | settle one open decision ticket | settle, close |
| implement | build one change and prove that it works | code, develop |
| deliver | build a set of tickets onto one branch | ship, execute |
| prototype | build throwaway code that answers a question | mock, spike |
| inspect | read a diff for problems and change nothing | audit, vet |
| survey | find where the structure of code is weak | assess, inventory |
| pack | put a session's state into one file that travels | bundle, transfer |

### 5.6 Prior Art

When a public skill outside the Plugin already does a planned capability:

- The capability stays a Gap, and `taxonomy.yaml` records `prior-art: <public URL>`.
- `authoring-scope-skill` states what the own skill does better.
- Before 1.0.0, the own skill must not lose a head-to-head trigger and quality Eval against the Prior Art.
- Outside text is never copied (section 14).

### 5.7 Portable Export

One skill per Skill Domain ([ADR 0002](adr/0002-domain-is-the-export-unit.md)):

- The Front Door becomes `SKILL.md`, and the Skill Domain's Internal Skills fold into its `references/`.
- Frontmatter is stripped to the six open-standard keys, and Claude Code variables and Qualified Names are rewritten.
- Skill Domains with `export: false` in `layers.yaml` (`authoring` and `inventory`) get no export.

`harness export [sd...]` writes `dist/portable/<sd>/` and lints it against the `portable` Profile:

- Only `active` and `deprecated` skills ship. A Skill Domain without an active Front Door named after it is skipped.
- Each folded skill becomes `references/<skill>.md`: its name, description, deliverable and input, then its body. Its own `references/`, `scripts/` and `assets/` files move beside it as `<dir>/<skill>-<file>`, and its links follow them. Evals stay in the source.
- A reference to a skill of the Skill Domain becomes a link to its reference file. A reference to a skill outside the Skill Domain becomes plain text that says the export does not include it. So the export of `ask` still lists every Front Door, as plain text.
- `${CLAUDE_SKILL_DIR}/` and `${CLAUDE_PLUGIN_ROOT}/` are dropped, so paths are relative to the skill folder. `$ARGUMENTS` becomes "the user's input". PORT-001 fails any variable the export cannot rewrite.
- `metadata.version` is the plugin version. A skill with TypeScript scripts adds a `compatibility` note that the export needs Bun.
- CI runs `harness export --repo-bound`, which also exports repo-bound Skill Domains, so the `portable` Profile checks real content on every PR. No Release attaches an export (ADR 0001, the note of 2026-12-23): 8 of the 12 hold references to skills they do not include, so some of their steps cannot be carried out. The command stays for a check, and so that this can be undone.

### 5.8 The Mission pane

`plugins/lucid/hooks/` is the one part of the plugin that is code and not a skill. `hooks.json` names the module `register.tsx`, which Claude Code loads in every session. It runs on the user's computer with the user's permissions. Without it, every skill works as before.

- **When it shows**: in an interactive session, once a tool call names a file of a Mission, in its path or in its command. A folder is a Mission when it holds a `mission.md`. The pane opens when the Mission changes, and `/mission` opens it again, or says how to open a Mission when there is none. In a session that is not interactive, such as `claude -p`, it shows nothing.
- **When it moves to another Mission**: when a tool call works in that one, which means that it names another `.md` file of it than `mission.md`, or writes its `mission.md`. Only reading a `mission.md` fills an empty pane, and does not replace the Mission on show, because `workspace-resume-work` reads the `mission.md` of several Missions to find the right one. A call that names several Missions changes nothing. A Mission that no longer has its `mission.md` leaves the pane empty.
- **Which paths it knows**: a `file_path` as it stands, also with spaces, and in a command each full path, quoted or escaped, with `~`, `$HOME` and `${HOME}` filled in. It runs nothing to find a path, so it leaves out a glob, another variable, a relative path and the text of a heredoc.
- **What it shows**: the goal; the current leg, or the next step without one; the open questions; and the latest evidence, or the latest log entry without an expedition. A part with no source in the files is left out.
- **What it reads**: the `.md` files directly in the Mission's folder, in `tickets/` and in `decisions/`, and no other file. It also sees the names of the `.claim` folders there. It also reads the variable `HOME`, or `USERPROFILE` without it, and checks whether a folder that a tool call names holds a `mission.md`. Every two seconds it lists them, and reads them again only when a name, a size or a change time differs. It changes no file and sends nothing.
- **Line starts**: `mission.ts` finds the parts by fixed line starts, so they are a contract with the skills that write the files.
  - With an expedition log, `expedition-*.md`, the one with `status: open` first: the goal is the first `Goal:` line, the leg is the last `Leg:` line, and the evidence is the last `Evidence:` line. An open question is a `Candidate:` line that no later `Picked:`, `Rejected:` or `Dropped:` line names. Before the first leg, the next step is the `next` of the log. `expedition-pursue-goal` writes each of these at the start of a line of its own.
  - Without a log: the goal is the heading of `mission.md`, the next step is worked out from the Tickets as described below, or is the `next` of `mission.md` without any, the open questions are the conditions that a `dream-*.md` marks `Unchecked`, and the latest log entry is the last one under `## Log` of `mission.md`.
  - With files in `tickets/` or `decisions/`, and no expedition log: the next step is each claimed Ticket, as `In work:`, and the ready one that comes first, as `Ready:`, by the rule in `shared/references/ticket-files.md`. It takes the title, `status` and `blocked-by` of each file, and the `.claim` folders. A Ticket that waits for a person says so only in its text, so the pane can still show it as ready. When every Ticket is closed, the pane says so above the `next` of `mission.md`.
  - With a `plan.md`, in both cases: its `Open:` entries are open questions too, except those marked "Superseded on" with a date. `planning-grill-plan` writes them, each as `- <date>: Open: <question>`.
- **Checks**: `mission.ts` calls nothing of Claude Code, so `bun test` covers it in `harness/test/mission-pane.test.ts`, which also takes the line formats from the skills and the workflow file rule and reads them back. `bun run test:pane` runs `hooks/register.test.ts` with `claude plugin test`, on a copy of `hooks/` in `dist/pane/`, because that command loads every test file of a plugin and cannot load the Bun tests of the skill scripts. CI runs it on Ubuntu with a pinned Claude Code; it needs no login. `bunfig.toml` keeps `bun test` away from that file. The Eval case `first-leg` of `expedition-pursue-goal` checks `Goal:`, `Leg:`, `Evidence:` and `Candidate:` in the log. No Eval case covers `Picked:`, `Rejected:` or `Dropped:`. The types of `hooks/` are checked by `tsc -p plugins/lucid/tsconfig.json --noEmit`, which needs the types that Claude Code writes to `plugins/lucid/.claude-plugin/types/` when it loads the plugin from the folder. Git ignores them, so CI does not run this check.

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
- The MCP server, the Store home (`~/.skills-harness`) and the `SKILLS_HARNESS_*` environment variables keep the name `skills-harness`.
- Bun is a declared dependency. Built-in `Bun.YAML` and `Bun.markdown` replace most libraries ([Research: Bun as the harness runtime](https://github.com/isakhauge/lucid/issues/8)).

### 8.2 Commands

| Command | Purpose | Section |
|---|---|---|
| `harness lint` | run the Linter | 8.3 |
| `harness eval` | run Evals through the Eval Runner | 8.4 |
| `harness export` | write `dist/portable/<sd>/` | 5.7 |
| `harness catalog` | write the Front Door catalog of `ask-suggest-skills` and its `metadata.requires` | 5.4 |
| `harness vendor` | copy a Shared File into skills, or refresh every copy | 4 |
| `harness standard build` | rewrite the Standard's generated blocks | 7 |
| `harness standard rule <id>` | print one rule's text (also the `standard_rule` MCP tool) | 7 |
| `harness store import` | import transcripts and CI artifacts into the Store | 9 |
| `harness store install-hook` | install the user-level SessionEnd hook | 9 |
| `harness store purge --before <date>` | delete Store rows | 9 |
| `harness improve` | turn queued Findings into Improvement Proposals | 10 |
| `harness suggest` | review Skill Suggestions and Gaps | 11 |
| `harness suggest add` | add an idea to the inbox | 11 |
| `harness release` | open a Release PR | 13 |
| `harness import <path>` | bring in one of the user's own skills | 14 |

MCP tools expose lint, eval and store, plus `suggest_add` and `standard_rule`. The server refuses a call with an unknown argument, and the `eval` tool starts a paid run only with `--paid`, so that a malformed call costs nothing. The CLI does not ask for `--paid`.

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
  - A Front Door holds the positive trigger cases of its Skill Domain: at least 3, with at least one `near-miss-…` folder that must not reach it (EVAL-002).
  - Each Internal Skill has `evals/trigger/direct-request/`: a user request for its job that must reach its Front Door first, not the Internal Skill (EVAL-003). It measures how soft the isolation is.
- Evals use a 3-run majority vote ([Research: methods and tools for evaluating skills](https://github.com/isakhauge/lucid/issues/5)): a case passes when most of its runs pass.
  - K=5 step-up (decision #102): a case starts at 3 runs. When those 3 are mixed (some pass, none ended in an error, some fail), the Runner runs 2 more of that case, `--case <name> --runs 2`, from the same cap, so it ends at 5 and passes by a majority of 5. A case with 3 equal results stays at 3. `--runs 1` and `--runs 5` never step up. A case's score is the mean over all its runs, so a stepped-up case weighs the same as any other in the skill's mean, and the Verdict's and Uplift's case-clustered math is unchanged. The step-up applies to the Control's cases too. When the cap is spent, a mixed case stays at 3 and the report names it; so is a mixed case of a first call that already stopped at the cap. Each step-up call has its own tool folder, `…/_tool/stepup-<case>/`, so it does not overwrite the first call's files.
- Grader tags (decision #102, EVAL-004): every grader of a quality case carries `tag: Task` or `tag: Format`. Differences, Uplift and Verdicts count Task Graders only. Format Graders gate the skill arm only: a run where one fails does not pass, and its score still counts its Task Graders. The Control drops Format Graders. A trigger grader needs no tag, and one with none is scored as Task. The Runner records each tag when it stages a case and strips the key, which `claude plugin eval` does not know. EVAL-004 shipped as a warning in 0.7.0 and is an error from 0.8.0 (section 7, Rollout).
- `harness eval [skill...]` runs one `claude plugin eval` per model and case kind, with `--ablation none`, and passes the budget left under the cap as `--max-cost-usd`. Step-up runs spend from the same cap. Once the cap is spent, it skips the rest and marks the results partial. It writes `report.json` and the raw results to `dist/evals/<timestamp>/`.
  - Each case run is kept as `dist/evals/<timestamp>/<kind>-<model>[-control]/<case>/run-<n>.json` (score and graders), with a copy of the run's trace as `run-<n>.trace.jsonl` beside it. `claude plugin eval` reports the trace as `tracePath`, `out/trace.jsonl` in a per-run temp folder `e-*`, and its result has no transcript key. The tool deletes that folder before it exits, so the Runner passes `--keep-temp`, copies the file when it exists, and then removes the folder; the report counts a run with no trace. The staged copy and the temp folders are deleted after the run; the copies are not. The tool's own output goes to `…/<kind>-<model>[-control]/_tool/` (`--output-dir`).
- `harness eval --control` also runs the Control: the quality cases of Internal Skills as plain requests, against a plugin copy with no skills. The built-in `--ablation with-without` does not fit, because it sends the same `/lucid:…` command to a run that has no such command. The Control leaves out Front Doors, which only route, and `repo` cases, whose copy of the repo holds the skills as files. It drops graders that check for the Skill tool.
- Uplift is the mean of the paired differences, skill score minus Control score, with a 95% interval from a bootstrap that resamples cases. The call is uplift (the interval is above 0), harm (below 0), no uplift (it holds 0) or unmeasured (fewer than 5 paired cases). Many graders check the skill's own output shape, so read Uplift as an upper bound.
- `harness eval --case <folder name>` runs only the named cases, and can be repeated. `--model <alias>` replaces `target-models` for one run, and can be repeated too.
- `harness eval --changed <commit>` runs the skills that changed since the merge base with that commit, then the Smoke Set. A change to any file of the skill's folder counts, vendored Shared Files included, except to `evals/baseline.json`.
  - The order is the changed skills' trigger cases, their quality cases, then the Smoke Set. Trigger cases may not spend the last 40% of the cap (`changedEvals.qualityShare` in the config) while there are quality cases to run. What a call leaves unspent goes on to the next.
  - The Smoke Set (`changedEvals.smokeCases`) is one plain trigger case per Front Door, run once each. It skips the Front Doors that changed, because they run their own cases. Its results stay out of the per-skill scores, get no Verdict and do not go into the Store.
- The report counts coverage: the cases of each skill that did not run, and the skills with no case run. A skill with no case run is "not run", never "0/0". `--summary <file>` adds the status (complete, partial or incomplete), the scores and the coverage to a file as Markdown.
- `harness eval --static` runs only the free static Baseline check.
- `harness eval --estimate` is free too. It shows each run's cases and agent runs, counting the step-up at its worst case (every case mixed), and the cap that bounds the cost. A Baseline holds no cost, so the cap is the only dollar figure it gives.
- A case tagged `repo` runs in a copy of this repo. The Runner gives the staged case a `case.yaml` whose `scaffold_script` clones the repo at its working state (`git stash create`, or HEAD when the tree is clean; untracked files are left out, so stage new files first), and passes `--scaffold`. `prompt.md` frontmatter has no scaffold key, so the scaffold must sit in `case.yaml`.
- A case without the `repo` tag can hold its own `scaffold.sh`, which builds its fixture in the empty workspace before the run. The Runner names it in the staged `case.yaml` and passes `--scaffold`. A fixture with a git repo needs one: the shell sandbox of a run can refuse the writes that `git init` makes in `.git/`. The script runs outside that sandbox, with the rights of the person who starts the Evals.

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
| Store judge passes, per nightly pass | $1 |

### 8.7 CI

- Every PR, forks included, runs these without secrets (`.github/workflows/harness-test.yml`):
  - the Linter;
  - the free graders (`regex`, `tool_used`, `tool_order`, `file_exists`). A grader needs an agent run, which needs a secret, so a PR checks every case and grader statically with `EVAL-001`;
  - the static Baseline check (`harness eval --static`).
- Paid Evals (`.github/workflows/paid-evals.yml`) run only when a maintainer starts the workflow by hand, or adds the `run-evals` label on a same-repo branch. A merge to `main` does not start them. Same-repo PRs get secrets on a plain `pull_request` event, so the workflow needs no `pull_request_target`. They need the `ANTHROPIC_API_KEY` secret, and they skip with a notice without it. Only the step that checks for the key and the step that runs the Evals can read it. The versions of Claude Code, the sandbox, Bun, the actions and the runner are pinned in the workflow, so that a shift in scores does not come from a new tool.
  - They run `harness eval --budget ci --changed <base>`. The base is `HEAD^`: the skills that the last merge changed, or those of the labeled PR. A run by hand can name an earlier base, such as the last Release tag.
  - The job summary shows the status, the scores and the skills that were not run. A partial run or a low score does not fail the job (section 8.8); a call that fails does.
- `bun run check` checks the types of the plugin scripts and of the Harness.
- `bun test`, the type check and the Linter run on Ubuntu and Windows. The hook test of the Mission pane (section 5.8) runs on Ubuntu. Paid Evals run on Ubuntu.
- CI uploads results as workflow artifacts. `harness store import` loads them into the user's Store.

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

- A pair of skills is flagged by shared trigger terms (2 or more content words of the `Use when …` clause, Skill Domain ids removed), or by near-duplicate names (2 edits or fewer).
- An Internal Skill's description claims no trigger (section 3.5), so it gives no trigger terms. In practice, trigger terms are shared only between Front Doors.
- Different closed-list verbs veto the flag. A Front Door paired with a skill of its own Skill Domain is also vetoed: it names its skills' situations by design, and it holds no verb.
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

- **Location**: `~/.skills-harness/store.sqlite`. It uses `bun:sqlite` in WAL mode. Migrations are versioned with `PRAGMA user_version`. The Store is never committed.
- **Capture**:
  - One idempotent transcript importer reads `~/.claude/projects/**/*.jsonl`.
  - Its checkpoint per file is the last record uuid plus a content hash, so a compaction rewrite forces a safe re-read. A file with the same size and mtime is skipped without a read.
  - A changed file replaces every row that came from it: each such row carries `source`, the hashed transcript path. So a re-import adds no rows.
  - It also imports Eval Runner `report.json` files, from local runs or CI artifacts, keyed by their content hash.
  - `SKILLS_HARNESS_HOME` moves the Store folder, and `SKILLS_HARNESS_TRANSCRIPTS` moves the transcripts root, for tests.
  - A user-level SessionEnd hook triggers the importer, and `harness store import` runs it by hand. `harness store install-hook` adds the hook to the user settings once and keeps every other setting. The hook runs `store import --hook`, which imports the session's transcript and its subagent transcripts.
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
  - research tables: `sessions`, `skill_invocations`, `invocation_tool_calls` (every tool call; a call outside a span has no Invocation), `feedback_events`, `prompt_fingerprints`, `subagent_links` (each Agent call of a main transcript, with the span open when it was called), `skill_registry` with FTS5, `missed_trigger_candidates`, `uncovered_patterns`, `transcript_ingest_state`, `skill_metrics_daily`;
  - Harness tables: `lint_runs`, `eval_runs`, `eval_results`, `compression_attempts`, `suggestion_candidates`, `proposals`.

  The base sketch is in [deep-dive-usage-signals](https://github.com/isakhauge/lucid/blob/research/deep-dive-usage-signals/docs/research/deep-dive-usage-signals.md).
- **Invocation**: a span from its anchor (a Skill tool call or a typed `/skill`) to the next anchor, the end of the user's turn, or the end of the session. `attributionSkill` only confirms that the turns inside the span belong to the skill.
  - Spans stay flat. Each records `parent_invocation_id`: the span open in the same turn when it anchored. The first span of a subagent transcript points at the span open in the main transcript when the Agent tool was called, matched by agent id. Work a caller does after its delegate returns stays in the delegate's span.
  - A Routing Miss is a Front Door span followed in the same session, within 2 user turns, by an anchor of a different Front Door, with no Delegation in between. A Front Door that does not fit hands the request on in the same turn (section 5.1), so the other Front Door is then its child span. That child is a Delegation only when `metadata.requires` of the first Front Door, or of a skill that called it in the same turn, declares it; otherwise it is a Routing Miss. REQ-003 keeps those declarations complete. The registry holds them for the Plugin's own skills; when they are not known, the child counts as a Delegation. One case stays hidden: a hand-on to a Front Door that is declared as well, such as from `building` to `inquiry`, counts as a Delegation.
  - A typed command is an anchor only when the next assistant record's `attributionSkill` names it, so built-in commands such as `/clear` are not.
  - The outcome is `interrupted`, `denied` (`toolDenialKind`), `error` (`is_error`) or `success`, in that order. `userModified` counts as a correction. A new span of a skill after one that did not succeed counts as a retry.
- **Public boundary**:
  - Only per-skill aggregates for `lucid:*`, at day granularity, and Eval results may reach the repo, PR bodies or issues.
  - Session ids, hashes, Fingerprints, paths, project and branch names, and other plugins' skill names never leave the Store.
  - Suggestion paraphrases leave it only after a human review.
- **Named queries** (`harness store query <name> [--public] [--json]`; thresholds in config `improvement`):
  - `weak-skills`: error, denial, interrupt, correction and retry rates above `weakRateMultiple` x the Plugin median, plus token and duration outliers, over 30 days. Medians and flags cover Internal Skills only. A Front Door is flagged only on its Routing Miss rate. A median of 0 is floored at one event in `weakMinInvocations`.
  - `unused-skills`: the Plugin's own registered skills with zero Invocations in 60 days.
  - `merge-candidates`: skill pairs invoked in the same session in most of their sessions (`mergeCoInvocationShare` of the less-used skill's sessions, each with `mergeMinSpans` spans). A pair joined by `parent_invocation_id`, directly or through a chain of parents, is skipped, because Delegation is no merge signal.
  - `missed-trigger-hotspots`: skills with `missedTriggerMin` or more judged misses in the window, with the count still unjudged.
  - `uncovered-workflows`: the top patterns by session support.
- **Public boundary in code**: `--public` keeps only the Plugin's own per-skill aggregates, with whitelisted fields, and refuses `uncovered-workflows`. A last check refuses output that holds any session id, hash, Fingerprint or other skill name from the Store.
- **Nightly pass** (`harness store nightly [--no-judge]`): the SessionEnd hook imports the session. If the last nightly pass is more than 24 hours old, the hook also starts one in the background. A pass runs these steps:
  - It refreshes `skill_registry` from the installed plugins, `~/.claude/skills` and this repo's plugin.
  - It runs the rollups into `skill_metrics_daily`.
  - It runs the missed-trigger audit. It reads the transcripts in memory and takes each prompt whose turn started no skill. FTS5 BM25 ranks the Plugin's own Front Doors, and the best one is a candidate when it shares two or more content words with the prompt. A judge (`claude -p` on `storeJudgeModel`, with no tools and no saved session) reads the unjudged candidates, newest first. It stops at the `budgetUsd.storeJudge` cap ($1) and reports how many it left unjudged. A later pass judges them while the transcript still exists.
  - It runs the workflow mining. It takes contiguous tool patterns of 3 to 6 steps outside every span. Repeats of one tool collapse to one step, and a pattern needs `suggestion.minSessions`, `minDays` and `minProjects`. A sub-pattern with the same support as a longer one is dropped.
  - It runs the named queries.
  - It runs the token recalibration: `count_tokens` on the Plugin's own `SKILL.md` files, when `ANTHROPIC_API_KEY` is set. The measured value goes to the Store and the report. A human copies it into config, so the pass edits no tracked file.
  - Harness runs set `SKILLS_HARNESS_NO_HOOK`, so their own sessions start no hook work.

## 10. Improvement Loop

Source: [Decide the Improvement Loop](https://github.com/isakhauge/lucid/issues/18).

- **Detect**: the nightly pass runs the named queries, which cost nothing, and queues Findings in the `proposals` table. A confirmed regression from CI (an imported Eval `report.json`) joins the same queue, and so do size and prose-metric lint warnings (`SIZE-*`, `LANG-004`). `harness improve` runs the same free detection first. A queue row has the kind, the query, the threshold, the value, its gap over the threshold, public evidence and the `SKILL.md` content hash. Its status is `queued`, `proposed`, `merged`, `rejected` or `failed`.
- **Fix**: `harness improve` runs by hand, under the $1 local cap.
  - It first syncs open proposals with `gh pr view`: a merged PR is done, and a PR closed without a merge is rejected.
  - It takes Findings in priority order and runs each fix headlessly in a git worktree on a branch `improve/<skill>-<kind>-<hash>`. A fix runs either as `claude -p` with a request to the `authoring` Front Door, which Delegates to the skill in the fix map, or as a Harness fix prompt (description optimization, compress-then-verify). The prompt tells the skill that the run is headless, so it asks no question and runs no paid Eval: the loop runs the gate itself. The gate's Evals use `harness eval --cap` with what is left of the cap.
  - A draft PR labeled `improvement` opens only when the fix passes its gate. A fix that changes no file fails. Every skill that the fix changed goes through the gate, new skills included. A skill that the fix deprecated is linted but not evaluated, because its cases moved to its successor.
  - The gate counts a Verdict only from Evals that ran to the end. "Not run" (a crash, or no cap left) and "partial" (the cap stopped the run) fail it.
  - "No baseline" is not a comparison. For a weak, over-budget or merge Finding, and for any other skill the fix changed, it passes only when every Eval case passed, and the PR then says that a drop was not measured. A regression needs "no regression". A missed trigger compares trigger rates only, so it needs a judged Baseline with a trigger-only mean. Without one it stays in the queue and costs nothing. An unused skill needs no Eval.

### 10.1 Thresholds

The thresholds are config values, and they apply to `lucid:*` skills only.

| Finding | Threshold |
|---|---|
| weak | a rate (error, denial, interrupt, correction or retry) at 2x or more of the Plugin median, with at least 10 Invocations in 30 days |
| unused | 0 Invocations in 60 days, for a skill older than 60 days |
| merge candidate | a pair co-invoked in 70% or more of either skill's spans, with at least 10 spans |
| missed trigger | 3 or more judge-confirmed misses in 30 days |
| confirmed regression | a Verdict of confirmed (section 8.8) |

### 10.2 Fix map

| Finding | Fix | Made by | Gate |
|---|---|---|---|
| confirmed regression | refine | `authoring-refine-skill` | the Verdict is back to no regression |
| missed trigger | description optimization | Harness command | Pareto gate: own trigger rate goes up, Plugin collisions do not; it waits for a judged Baseline with a trigger-only mean |
| weak | refine | `authoring-refine-skill` | lint is clean and the Verdict does not regress; with no Baseline, every case passes |
| over budget, or prose-metric warnings | compress-then-verify | Harness command | the change is kept only if Evals hold |
| merge candidate | reshape | `authoring-reshape-skills` | trigger-eval carry-over |
| unused | retire | `authoring-retire-skill` | the lifecycle rules (section 13) |

**Priority**: harm first, in the order of the table. Within one Finding kind, the largest gap over the threshold goes first.

### 10.3 Limits and memory

- **Rate limit**: at most 3 open Improvement Proposals, and at most 1 for each skill.
- **Failed fix**: when the gate fails, no PR opens, and the branch is deleted. The Store records a failed attempt, and the Finding goes to a "needs human" list in the `harness improve` report.
- **Cap**: once the $1 local cap is spent, the rest of the queue waits for a later run.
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
- The actions are `harness suggest accept <id> --name <sd-verb-object> --text "<deliverable>" [--concern "<new Skill Domain concern>" --layer <n>]`, `reject <id> --reason "<why>"` and `defer <id> [--days n]` (14 days by default).
- `harness suggest` also lists open Gaps, ranked by Store evidence.
- Only text the user approves leaves the Store.

### 11.4 Accept

- Accepting checks the scope bar in code first (section 11.5; the third reason checks the local denylist). Then it writes a planned capability with the approved one-line paraphrase to `taxonomy.yaml`, which creates a Gap.
- `authoring-scope-skill` starts from that Gap.
- A candidate whose name starts with no known Skill Domain adds a planned Skill Domain to `layers.yaml`, with the `--concern` and `--layer` given, and its Glossary term.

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

| Skill | Deliverable |
|---|---|
| `authoring` (Front Door) | the result of the authoring skill that fits the request, and the next step |
| `authoring-scope-skill` | a Skill Brief, plus `evals/trigger` and `evals/quality` cases |
| `authoring-draft-skill` | the full skill folder, written from a Skill Brief |
| `authoring-check-skill` | a check report: Linter findings, the Verdict against the Baseline, and the fix order |
| `authoring-refine-skill` | a revised skill whose Verdict does not regress |
| `authoring-reshape-skills` | a new skill set from a split or merge |
| `authoring-retire-skill` | a deprecated skill with a redirect to its successor |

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
  - Runs the collision check first, against the Situation of every row of the Front Door.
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
  - Writes the body in the template (section 3.7), with Moves shaped by Task Type and Definition of done from `metadata.deliverable`. For a Front Door, writes the description by FM-006 with the hook from the Skill Domain's Glossary entry.
  - When an Internal Skill goes `active`, it adds the planned row to its Front Door's routing table and the skill to the Front Door's `metadata.requires`.
  - For a Front Door, it writes the routing table from the planned rows, sets the Skill Domain's `status` in `layers.yaml` to `active`, and runs `harness catalog`. An Internal Skill and its Front Door Brief are drafted in one change, the Front Door last.
- **check**:
  - Always runs the free Linter.
  - Review adds: the hook is the Skill Domain's; `Use when` names every branch; Definition of done agrees with `metadata.deliverable`; each Principle has its reason; Boundaries name no skill and hand back; no "You are…"; for a rewrite, every invariant of the old body is present and growth is about 1.5× or the old body was too thin.
  - Runs paid Evals only when lint is clean, and only after it shows the cost estimate (`harness eval <name> --estimate`) and the user agrees (local cap: $1).
  - Never edits the skill.
- **refine**:
  - Takes a check report, an Improvement Proposal or the user's feedback as input, or an imported skill with `status: migrating`.
  - Converts a `migrating` skill to an Internal Skill: it sets `user-invocable: false`, writes the Internal Skill description, adds the row to the Front Door and to its `metadata.requires`, and adds the trigger cases. Then it sets the skill to `active` once it is lint-clean.
  - Edits the skill, then runs the Linter and the Evals. It is done when lint is clean and the Verdict does not regress.
  - Adds new terms to GLOSSARY.md, and runs `harness catalog` when a Front Door or a description changes.
  - Never edits the Baseline.
- **reshape**:
  - Fires on the split and merge triggers (section 4).
  - The union of the old skills' trigger evals must route correctly on the new set.
  - The Front Door's routing table and the `metadata.requires` references update in the same change.
  - The new skills' capabilities are added as `active`. The parents' capabilities stay until the Release marks them retired.
  - Versions carry forward as section 13 describes.
- **retire**:
  - Carries out the lifecycle rules (section 13). If the successor already has a row, it folds the retired skill's Situation into that row; otherwise it points the row to the successor. With `successor: none`, it removes the row.
  - Re-points the Front Door's trigger cases to the successor, or removes them with `successor: none`.
  - Leaves the capability for the Release to mark retired.
- Splitting, merging or retiring a Front Door, or removing a whole Skill Domain, is out of scope for reshape and retire.

### 12.4 Front Door routing

Each row names the Internal Skill to Delegate to, what the Front Door expects back, and the next step it names.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| a new idea, or an accepted Skill Suggestion (a Gap) | `lucid:authoring-scope-skill` | a Skill Brief, with its trigger and quality evals | draft the skill's body |
| a Skill Brief (`status: scoped`) that is ready for its body | `lucid:authoring-draft-skill` | the full skill folder, with no lint errors | check the skill |
| a question whether a skill is good | `lucid:authoring-check-skill` | a check report: the Linter findings, the Verdict and the fix order | refine the skill from the report |
| a check report, an Improvement Proposal or feedback on a skill, or an imported skill (`status: migrating`) | `lucid:authoring-refine-skill` | a revised skill whose Verdict does not regress, or the reason to leave it as it is | check the skill again, if it changed |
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

- `--report <file>` reads an Eval report. Its Verdicts decide which judged Baselines are re-recorded and which regressions block. A partial report, cut short by the cost cap, is refused, and so is a report of one kind of case only (`--kind`), or one in which a run of the skill arm failed to start.
- `--raise <skill>=<level>` raises one skill's bump.
- The override line for a confirmed regression is `- Override <skill>: <reason>`, under `## Unreleased`. The Release moves the `## Unreleased` lines into the new section's What changed part, the overrides after the notes.
- A Release needs at least one note for users under `## Unreleased`. An override line alone is no note.
- A Front Door that routes to a removed skill drops the route, which is a PATCH bump.
- When `layers.yaml` or the look of the map has changed since the last Release, run `bun run pictures` first and commit the result. It retakes the README's two pictures of the skill map, and needs Chrome or Chromium. It writes nothing and names the problem unless every Skill Domain is in the picture on its Layer.
- The first Release has no tag to compare with: it keeps every version as it is.
- `.github/workflows/release.yml` runs when a push to `main` changes `plugin.json` or `CHANGELOG.md`. A first Release keeps its version, so it changes only `CHANGELOG.md`. If the version has no GitHub Release, it tags the commit, unless the tag exists, and publishes the GitHub Release. So a run that failed halfway can be run again, and a run after a complete Release changes nothing.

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
  - `--name <name>` renames the skill. The name's prefix is its Skill Domain, so there is no Skill Domain flag. Other frontmatter keys and `metadata` values are kept, as strings, for the refine step to sort out.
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
  - **Locally**, it checks every file against a denylist in `~/.skills-harness/denylist.txt` (one term per line; `SKILLS_HARNESS_DENYLIST` overrides the path). That file is never committed, so the names it guards never appear in the repo. A finding cites the denylist line, never the term.
  - **On import**, `harness import` runs the rule before it copies anything, and refuses any hit.
  - **In CI**, the rule runs a committed generic pattern set only (email addresses, internal hostnames). Placeholder domains (`example.com`) and GitHub no-reply addresses are allowed. Locally, the generic set runs too.

## 15. Bootstrap order

These steps are decided in [Decide the authoring Domain's skills](https://github.com/isakhauge/lucid/issues/17). Build them in this order:

1. Build the Linter and its rule registry with fixtures (section 8.3).
2. Write `authoring-scope-skill` and `authoring-draft-skill` by hand against the Standard.
3. Build `authoring-check-skill`.
4. Use scope and draft to rebuild scope and draft themselves.
5. Use scope and draft to write `authoring-refine-skill`, `authoring-reshape-skills`, `authoring-retire-skill` and the `authoring` Front Door.
6. Activate the `language` Skill Domain next (section 5.4).

The first Harness PR also deletes `example-skill`.

## 16. Open details for the build

These details are small. Settle each one in the build, and change no decision to do it:

- **Areas of the Standard**: the list in section 7 is an example. The final area set follows the rule id prefixes in the registry.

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
