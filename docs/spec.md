# Collection spec

This is the buildable spec for the `isakhauge-skills` Collection. It covers the Skill Standard, the Harness, the Store, the Improvement Loop, the Skill Suggestion pipeline, the Authoring Skills and the skill lifecycle.

It puts the resolved decision tickets from the map [Map: gold-standard skill collection: standard, harness, improvement loop](https://github.com/isakhauge/skills/issues/1) into one document. Each section links its source ticket. When this document and a ticket disagree, the ticket wins; correct this document to match it. Terms are used as [GLOSSARY.md](../GLOSSARY.md) defines them. Decisions that are hard to reverse have ADRs in [docs/adr/](adr/).

Building is a separate effort. This document describes the target, and section 15 gives the bootstrap order.

## Contents

1. [Principles](#1-principles)
2. [Repository layout](#2-repository-layout)
3. [Skill anatomy](#3-skill-anatomy)
4. [Size, atomicity and reuse](#4-size-atomicity-and-reuse)
5. [Domains, Taxonomy and naming](#5-domains-taxonomy-and-naming)
6. [Language and style](#6-language-and-style)
7. [The Skill Standard document](#7-the-skill-standard-document)
8. [Harness](#8-harness)
9. [Store](#9-store)
10. [Improvement Loop](#10-improvement-loop)
11. [Skill Suggestion pipeline](#11-skill-suggestion-pipeline)
12. [The authoring Domain](#12-the-authoring-domain)
13. [Lifecycle: versions, releases, retirement](#13-lifecycle-versions-releases-retirement)
14. [Migration, imports and privacy](#14-migration-imports-and-privacy)
15. [Bootstrap order](#15-bootstrap-order)
16. [Open details for the build](#16-open-details-for-the-build)
17. [Sources](#17-sources)

## 1. Principles

- **Portable core, Claude Code source.** Skills are valid Agent Skills (open standard). Source skills may use an allowlisted set of Claude Code keys, and the Harness generates a Portable Export for other surfaces.
- **One verb, one deliverable.** Every skill does one job and belongs to exactly one Domain.
- **User-invoked by default.** A skill is Model-invoked only with a recorded reason.
- **Rules are code.** Every rule in the Skill Standard has an id, a severity and fixtures in a code registry. The Standard's rule tables are generated from that registry.
- **Measure, then change.** Evals come before a skill's body. Every change is measured against a per-skill Baseline.
- **A human always merges.** The Improvement Loop and the Skill Suggestion pipeline propose changes; they never merge them.
- **Private data stays private.** The repo is public. The Store is per-user and content-free, and only day-level aggregates for the Collection's own skills may leave it.
- **One source of truth.** Terms live in the Glossary, Domains and verbs live in `taxonomy.yaml`, and decisions live in ADRs and tickets. Other files link to them and never restate them.

## 2. Repository layout

```text
.claude-plugin/
  marketplace.json       marketplace manifest; source ./plugins/isakhauge-skills (gains a version field)
plugins/isakhauge-skills/
  .claude-plugin/
    plugin.json          plugin manifest (version written by `harness release`)
  skills/<name>/         one folder per skill, flat (section 3)
.mcp.json                dev-only project MCP config that starts the Harness
package.json, bun.lock   Bun workspace root (`bun run harness`, `bun test harness`)
GLOSSARY.md              terms and _Avoid_ aliases (Linter source)
taxonomy.yaml            Domains, capabilities, closed verb list
CHANGELOG.md             one section per Release
README.md                includes the list of collections the Collection learned from
standard/                the Skill Standard (section 7)
shared/                  Shared Files, vendored into skills by the Harness
harness/                 Bun package: core library, CLI, MCP stdio server, config.json
docs/adr/                ADRs
docs/spec.md             this document
dist/portable/<domain>/  Portable Export output (gitignored)
```

The plugin ships skills only: the plugin root is `plugins/isakhauge-skills/`, so the repo-root `.mcp.json`, the Harness and the docs stay out of every install ([ADR 0006](adr/0006-plugin-lives-in-a-subfolder.md)). The Harness is repo-only ([ADR 0003](adr/0003-repo-only-harness-wrapping-plugin-eval.md)). `.claude/`, `node_modules/` and `dist/` are gitignored.

In the rest of this document, `skills/<name>/` is short for `plugins/isakhauge-skills/skills/<name>/`.

## 3. Skill anatomy

Source: [Decide skill anatomy and frontmatter rules](https://github.com/isakhauge/skills/issues/9), [ADR 0001](adr/0001-source-skills-with-portable-export.md).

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

All Collection data lives in `metadata`, as a closed key set. An unknown key is a Linter error. Every value is a string, because the open standard defines `metadata` as a map from strings to strings.

| Key | Required | Value | Source |
|---|---|---|---|
| `domain` | yes | a Domain id from `taxonomy.yaml` | [#10](https://github.com/isakhauge/skills/issues/10), [#11](https://github.com/isakhauge/skills/issues/11) |
| `task-type` | yes | `sequential` \| `mixed` \| `judgment` | [#12](https://github.com/isakhauge/skills/issues/12) |
| `deliverable` | yes | one line naming the skill's one deliverable | [#17](https://github.com/isakhauge/skills/issues/17) |
| `version` | yes | SemVer | [#20](https://github.com/isakhauge/skills/issues/20) |
| `status` | yes | `scoped` \| `migrating` \| `active` \| `deprecated` | [#20](https://github.com/isakhauge/skills/issues/20), [#23](https://github.com/isakhauge/skills/issues/23) |
| `successor` | when `deprecated` | a skill name, or `none` | [#20](https://github.com/isakhauge/skills/issues/20) |
| `requires` | when the body references another skill | space-separated `isakhauge-skills:<name>` references | [#10](https://github.com/isakhauge/skills/issues/10) |
| `invocation-reason` | when Model-invoked, and only then | why the skill must be Model-invoked | [#9](https://github.com/isakhauge/skills/issues/9) |

### 3.4 `name`

- The strictest intersection of the three Anthropic sources: 1–64 characters, `^[a-z0-9]+(-[a-z0-9]+)*$`, no `claude` or `anthropic` substring, no `<` or `>`.
- It equals the folder name.
- It follows the naming grammar in section 5.2.

### 3.5 `description`

Model-invoked Skills, and every Front Door, use the full grammar:

1. A what-clause in the third person, verb first.
2. `Use when …`, with two or more distinct branches.
3. `Not for …, see <sibling>.`, only when the collision rule (section 8.9) flags a sibling.

Limits: at most 1,024 characters. The what-clause and the first trigger fall inside the first ~300 characters. The Linter checks shape, person, length, emphasis words and disambiguation. Evals judge the wording.

Other User-invoked Skills carry a one-line summary for people.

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

- There is no template, only shape rules.
- Do not open with an H1 that restates the name.
- Write steps as a numbered list. Each step has a checkable completion criterion.
- Group reference material by concept.
- Use relative forward-slash links, one level deep, and say whether to read or to run the target.
- Claude Code variables (`${CLAUDE_SKILL_DIR}`, …) are allowed only in the source. The export rewrites them.

### 3.8 Scripts

Scripts are Bun TypeScript, in `.ts` files or `.tsx` files for JSX. No sandbox surface confirms Bun ([Research: script runtimes available in skill sandboxes](https://github.com/isakhauge/skills/issues/16)), so a skill with scripts is marked non-portable in its export until a sandbox runtime is verified.

A Script Skill's body only runs its own script, such as a local app. It may have no `evals/quality/` cases: its `scripts/*.test.ts` tests stand in for them, because a model-run quality case would grade a deterministic program at a model's price. It keeps its trigger cases, which test its description (`EVAL-002`).

### 3.9 Invocation

A skill is User-invoked by default (`disable-model-invocation: true`). It is Model-invoked only when the agent or another skill must reach it on its own, and then it records the reason in `metadata`.

## 4. Size, atomicity and reuse

Source: [Decide size, atomicity and reuse rules](https://github.com/isakhauge/skills/issues/10), [ADR 0002](adr/0002-domain-is-the-export-unit.md).

| Rule | Limit |
|---|---|
| Body | over 2,000 tokens: warning (asks for disclosure); over 5,000 tokens: error |
| Reference file | over 100 lines: needs a table of contents in its first 30 lines (error); over 10,000 tokens: warning |
| Model-invoked descriptions | 4,000 characters shared across the whole Collection (error) |
| Front Door body | under 1,000 tokens (error) |

Tokens are counted with the calibrated local estimate (section 8.10).

- **Atomicity**: one main verb in the what-clause and one checkable deliverable. Branches are cases of that one job. The Linter checks the verb; Evals and review check the rest.
- **Shared Files**: a Shared File lives once in `shared/references/`, `shared/scripts/` or `shared/assets/`. `harness vendor <shared/part/file> <skill...>` copies it to the same path in each consumer as a committed copy. The copy's first line is a generated-from header in the file's comment syntax, so a Shared File must be a type that can hold a comment. `harness vendor` with no arguments refreshes every copy. Drift between the copy and the source is a Linter error.
- **Cross-skill references**: the body names `isakhauge-skills:<name>`, and the skill declares the reference in `metadata.requires`. The Linter checks that the target exists, that the graph has no cycle, and that every body reference is declared. The export rewrites references to the bare name. A skill names its next skill in the namespaced form. A redirect back to an earlier skill (for example from draft to scope) uses the bare name and is not declared, so the graph stays acyclic.
- **Split** a skill when it fails the atomicity test, when its body is still over 5,000 tokens after disclosure, or when a branch needs its own invocation.
- **Merge** two skills when the Improvement Loop finds a collision that "Not for" cannot fix, or high co-invocation in the Store. A human decides.

## 5. Domains, Taxonomy and naming

Source: [Decide naming grammar and domain taxonomy](https://github.com/isakhauge/skills/issues/11), [Decide size, atomicity and reuse rules](https://github.com/isakhauge/skills/issues/10), [Decide the seed capabilities of the planned Domains](https://github.com/isakhauge/skills/issues/21).

### 5.1 Domains and Front Doors

- Every skill belongs to exactly one Domain (`metadata.domain`).
- Every Domain has one Front Door. The Front Door is a User-invoked router named with the bare Domain id (for example `/isakhauge-skills:authoring`). It names the Domain's skills and when to use each one, and it holds no procedure.
- A Domain id is one lowercase noun, at most 12 characters. Every Domain name is also a Glossary term.
- **Boundary rule**: when the output is knowledge, the skill goes in `inquiry`. Decisions go in `planning`, insight goes in `thinking`, and words and their meaning go in `language`. Skills about skills go in `authoring`.

### 5.2 Naming grammar

- A name is `<domain>-<verb>-<object>`, imperative (for example `authoring-draft-skill`). The only exception is the Front Door, which is the bare Domain id.
- Skill folders stay flat: `skills/<name>/`.
- The verb comes from the closed verb list. The Linter checks that the prefix equals `metadata.domain`, and that the name's verb equals the description's main verb.
- Objects use Glossary terms where one exists.

### 5.3 `taxonomy.yaml`

`taxonomy.yaml` sits at the repo root. It holds:

- **Domains**: `id`, `purpose`, `status` (`planned` | `active` | `retired`), and `export` (`false` for repo-bound Domains).
- **Capabilities** for each Domain: name, a one-line deliverable, and status (`planned` while it is a Gap, `active` once a skill covers it, or `retired` with its `successor`). A capability may also carry `prior-art: <public URL>`.
- **The closed verb list**: for each verb, a one-line meaning and the synonyms banned in skill names. Banned synonyms apply only to the verb of a skill name, so words like "lint" stay valid in prose, and a banned word may be an object (`inquiry-grill-plan`).

A planned capability that no skill covers is a Gap. Adding a verb needs an edit to the list.

### 5.4 Domains and seed capabilities

| Domain | Status | Capabilities |
|---|---|---|
| `authoring` | active, `export: false` | scope, draft, check, refine, reshape, retire (section 12) |
| `language` | active | `language-define-term`, `language-compress-prose`, `language-simplify-prose`, `language-name-concept` |
| `inquiry` | active | `inquiry-grill-plan`, `inquiry-research-question`, `inquiry-explore-codebase`, `inquiry-diagnose-bug` |
| `planning` | active | `planning-chart-map`, `planning-slice-plan`, `planning-record-decision`, `planning-weigh-options` |
| `thinking` | active | `thinking-critique-idea`, `thinking-premortem-plan`, `thinking-decompose-problem`, `thinking-explain-concept` |

`language` went active first because the `authoring` skills and the Improvement Loop rely on define-term and compress-prose.

Deliverables of the planned capabilities:

| Capability | Deliverable |
|---|---|
| grill-plan | an interview of a person, one question round at a time, until the plan is a shared understanding |
| research-question | findings from high-trust primary sources, with citations |
| explore-codebase | a map of how an area of code works (symbols, call paths, data flow) |
| diagnose-bug | a root cause with evidence, and no fix |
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
- `thinking-explain-concept` starts from a concept. `language-simplify-prose` starts from existing text. The first step of each names the other.
- `inquiry-grill-plan` draws out the person's intent, and `thinking-critique-idea` judges the idea. The first step of each also names the other.
- These pairs use different verbs, so the collision rule does not flag them, and a "Not for … see <sibling>" clause in their descriptions would fail `COLL-002`.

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

### 5.6 Prior Art

When a public skill outside the Collection already does a planned capability:

- The capability stays a Gap, and `taxonomy.yaml` records `prior-art: <public URL>`.
- `authoring-scope-skill` states what the own skill does better.
- Before 1.0.0, the own skill must not lose a head-to-head trigger and quality Eval against the Prior Art.
- Outside text is never copied (section 14).

### 5.7 Portable Export

One skill per Domain ([ADR 0002](adr/0002-domain-is-the-export-unit.md)):

- The Front Door becomes `SKILL.md`, and the Domain's other skills fold into its `references/`.
- Frontmatter is stripped to the six open-standard keys, and Claude Code variables and namespaced references are rewritten.
- Domains with `export: false` (today, `authoring`) get no export.

`harness export [domain...]` writes `dist/portable/<domain>/` and lints it against the `portable` Profile:

- Only `active` and `deprecated` skills ship. A Domain without an active Front Door named after it is skipped.
- Each folded skill becomes `references/<skill>.md`: its name, description, deliverable and input, then its body. Its own `references/`, `scripts/` and `assets/` files move beside it as `<dir>/<skill>-<file>`, and its links follow them. Evals stay in the source.
- A reference to a skill of the Domain becomes a link to its reference file. A reference to a skill outside the Domain becomes plain text that says the export does not include it.
- `${CLAUDE_SKILL_DIR}/` and `${CLAUDE_PLUGIN_ROOT}/` are dropped, so paths are relative to the skill folder. `$ARGUMENTS` becomes "the user's input". PORT-001 fails any variable the export cannot rewrite.
- `metadata.version` is the plugin version. A skill with TypeScript scripts adds a `compatibility` note that the export needs Bun.
- CI runs `harness export --repo-bound`, which also exports repo-bound Domains, so the `portable` Profile checks real content on every PR. The release workflow zips each export and attaches it to the GitHub Release.

## 6. Language and style

Source: [Decide the language and style rules](https://github.com/isakhauge/skills/issues/12).

| Rule | Check |
|---|---|
| **Register**: dense imperative, active voice, one instruction per sentence, Leading Words, no filler. Terse fragments only in `sequential` skills; `judgment` skills keep full sentences. | Eval, warnings |
| **Task Type**: `metadata.task-type` is required. | error |
| **Emphasis**: ALL-CAPS or bold MUST, CRITICAL, ALWAYS, NEVER or IMPORTANT is banned everywhere. A bold span counts when it opens with the word. A lowercase "never" in a guardrail stays allowed. | error |
| **Negation**: steer by the positive target. A prohibition is only a guardrail that cannot be phrased positively, and it comes with its positive target. | warning on 2+ qualifying clauses or on cyclic exceptions; routes to a reorder Eval |
| **Glossary aliases**: any `_Avoid_` alias, in any tracked file. The Linter parses the `**Term**:` / `_Avoid_:` format in GLOSSARY.md directly. It matches any case, hyphens for spaces and plurals. A snake_case identifier is code and is not matched. | error |
| **Filler**: no-op phrases such as "please", "make sure to", "it is important to", "basically", "simply", "in order to". The full list lives in the rule registry. | error |
| **Prose metrics**: hedges, passive voice, nominalizations, sentence length and noun stacks, relative to the Collection's own baseline: the median across skills, once there are `prose.minSkills` skills. A skill warns above `prose.factor` times the median. | warning, routes to Eval |
| **Leading Words**: a Leading Word used by two or more skills is a Glossary term. A skill marks a Leading Word in italics (`_tight_`). | error |
| **Output Register**: a skill that writes text for people (docs, PRs, issues, commit messages) names that text's register separately. That text is never terse. | review |
| **Spelling**: American English. | warning on British variants |

**Density budgets**: start at about 14–20x (`sequential`), 5x (`mixed`) and 3x (`judgment`) compression against a plain-prose draft. The numbers live in one config file. The Improvement Loop proposes tuning from compress-then-verify data in the Store.

**Flagged ambiguities**: an append-only log at the end of GLOSSARY.md.

## 7. The Skill Standard document

Source: [Decide the Skill Standard document form](https://github.com/isakhauge/skills/issues/22).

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

Source: [Decide harness architecture](https://github.com/isakhauge/skills/issues/13), [ADR 0003](adr/0003-repo-only-harness-wrapping-plugin-eval.md).

### 8.1 Shape

- The Harness is a repo-only Bun package in `harness/`, reached through the project-level `.mcp.json`.
- It is one core library with two thin adapters:
  - the CLI, which serves CI, hooks and people;
  - the MCP stdio server, which serves Authoring Skills with structured JSON and keeps a warm Store connection.
- Bun is a declared dependency. Built-in `Bun.YAML` and `Bun.markdown` replace most libraries ([Research: Bun as the harness runtime](https://github.com/isakhauge/skills/issues/8)).

### 8.2 Commands

| Command | Purpose | Section |
|---|---|---|
| `harness lint` | run the Linter | 8.3 |
| `harness eval` | run Evals through the Eval Runner | 8.4 |
| `harness export` | write `dist/portable/<domain>/` | 5.7 |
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

MCP tools expose lint, eval and store, plus `suggest_add` and `standard_rule`.

### 8.3 Rule registry and Linter

- Rules live in a code registry. Ids are `<AREA>-<NNN>` (for example `FM-001`, `LANG-020`).
- Each rule has a severity, a Profile scope, a one-line statement, a rationale, and an optional `promotes-in` value.
- A rule checks one skill, or the Collection as a whole: every tracked file, or what two or more skills share.
- Every rule needs at least one passing and one failing fixture, run by `bun test`. The registry refuses a rule without them.
- The Linter is deterministic and calls no model.

### 8.4 Eval Runner

- It wraps `claude plugin eval`.
- `claude plugin eval` refuses an eval directory inside the plugin's `skills/`, so the Eval Runner stages each skill's `evals/trigger/` and `evals/quality/` cases into a directory outside `skills/` before each run. It grants `Write` and `Edit` with `--allow-tools`, and `Bash` and the web tools only when a case lists them. A shell grant needs a sandbox, and on a machine without one (Windows) Claude Code refuses every run of the invocation.
- It adds per-skill tags (`skill:<name>`), Baselines, Verdicts, the Collection-wide trigger matrix and Store writes.
- Evals use a 3-run majority vote ([Research: methods and tools for evaluating skills](https://github.com/isakhauge/skills/issues/5)): a case passes when most of its runs pass.
- `harness eval [skill...]` runs one `claude plugin eval` per model and case kind, with `--ablation none`, and passes the budget left under the cap as `--max-cost-usd`. Once the cap is spent, it skips the rest and marks the results partial. It writes `report.json` and the raw results to `dist/evals/<timestamp>/`.
- `harness eval --static` runs only the free static Baseline check.
- `harness eval --estimate` is free too. It shows each run's cases and agent runs, and the cap that bounds the cost. A Baseline holds no cost, so the cap is the only dollar figure it gives.
- A case tagged `repo` runs in a copy of this repo. The Runner gives the staged case a `case.yaml` whose `scaffold_script` clones the repo at its working state (`git stash create`, or HEAD when the tree is clean; untracked files are left out, so stage new files first), and passes `--scaffold`. `prompt.md` frontmatter has no scaffold key, so the scaffold must sit in `case.yaml`.

### 8.5 Models

Models come from config:

- Trigger Evals run on each model in `target-models` (default: Claude Sonnet 5.5).
- The Eval judge is Claude Opus 5.5. The Store's missed-trigger judge is the cheaper `storeJudgeModel` (default: Claude Haiku 5.5).

### 8.6 Budget caps

The caps are config values, passed as `--max-cost-usd`.

| Run | Cap |
|---|---|
| Local | $1 |
| CI | $5 |
| Nightly (includes the full trigger matrix) | $10 |
| Store judge passes, per nightly pass | $1 |

### 8.7 CI

- Every PR, forks included, runs these without secrets (`.github/workflows/harness-test.yml`):
  - the Linter;
  - the free graders (`regex`, `tool_used`, `tool_order`, `file_exists`). A grader needs an agent run, which needs a secret, so a PR checks every case and grader statically with `EVAL-001`;
  - the static Baseline check (`harness eval --static`).
- Paid Evals (`.github/workflows/paid-evals.yml`) run only after a merge to `main`, or when a maintainer adds the `run-evals` label on a same-repo branch. Same-repo PRs get secrets on a plain `pull_request` event, so the workflow needs no `pull_request_target`. They need the `ANTHROPIC_API_KEY` secret, and they skip with a notice without it.
- `bun test` and the Linter run on Ubuntu and Windows. Paid Evals run on Ubuntu.
- CI uploads results as workflow artifacts. `harness store import` loads them into the user's Store.

### 8.8 Baselines and Verdicts

`skills/<name>/evals/baseline.json` holds two entries:

- a static entry, gated by content hash, that must match exactly;
- a judged entry with the mean, the 95% CI and the MDE, over case scores. The MDE is 2.8 × √2 × the standard error (a two-sample comparison at 80% power and α = 0.05).

A judged change gets a Verdict: no regression (no drop), inconclusive (a drop below the MDE) or confirmed (a drop of at least the MDE). A skill without a judged entry gets "no baseline".

- A confirmed regression opens an Improvement Proposal. It never blocks a merge.
- A confirmed regression blocks the Release PR (section 13).
- Only `harness release` re-records Baselines (section 13).

### 8.9 Collision rule

- A pair of skills is flagged by shared trigger terms (2 or more content words of the `Use when …` clause, Domain ids removed), or by near-duplicate names (2 edits or fewer).
- Different closed-list verbs veto the flag. A Front Door paired with a skill of its own Domain is also vetoed: it names its skills' situations by design, and it holds no verb.
- A pinned local embedding model adds a similarity score. It is cached and offline, and it runs after Domain terms are removed. `harness collisions --similarity` reports it. The model id and revision are pinned in config. The package is an opt-in install (`bun add --cwd harness --no-save @huggingface/transformers@3`), because it adds about 400 MB, and `--download` fills the cache once.
- A flagged pair needs a "Not for" clause, both ways (`COLL-001`). A "Not for" clause on a pair that is not flagged is a warning (`COLL-002`).

### 8.10 Tokens

The Harness uses a calibrated local characters-per-token estimate, kept in config. The nightly pass recalibrates it against `count_tokens`.

### 8.11 Spec drift

A weekly scheduled Action (`.github/workflows/spec-drift.yml`) compares `docs/specification.mdx` in `agentskills/agentskills` with the state in `.github/spec-drift.json`. It opens or updates a `spec-drift` issue when the spec changes, or when the first versioned release ships. It makes no model call. A human resolves the issue by updating `.github/spec-drift.json`.

### 8.12 Config

All tunable values live in config:

- `target-models` and the budget caps;
- the Improvement Loop thresholds and the Skill Suggestion thresholds;
- the density budgets and the prose-metric baseline (`prose.minSkills`, `prose.factor`);
- the characters-per-token estimate;
- the list of external collection repos.

## 9. Store

Source: [Decide Store schema and data capture](https://github.com/isakhauge/skills/issues/14), [ADR 0004](adr/0004-content-free-store-fed-by-transcript-import.md), [Research: Claude Code signals available for skill telemetry](https://github.com/isakhauge/skills/issues/7).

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
  - research tables: `sessions`, `skill_invocations`, `invocation_tool_calls` (every tool call; a call outside a span has no Invocation), `feedback_events`, `prompt_fingerprints`, `skill_registry` with FTS5, `missed_trigger_candidates`, `uncovered_patterns`, `transcript_ingest_state`, `skill_metrics_daily`;
  - Harness tables: `lint_runs`, `eval_runs`, `eval_results`, `compression_attempts`, `suggestion_candidates`, `proposals`.

  The base sketch is in [deep-dive-usage-signals](https://github.com/isakhauge/skills/blob/research/deep-dive-usage-signals/docs/research/deep-dive-usage-signals.md).
- **Invocation**: a span from its anchor (a Skill tool call or a typed `/skill`) to the next anchor, the end of the user's turn, or the end of the session. `attributionSkill` only confirms that the turns inside the span belong to the skill.
  - A typed command is an anchor only when the next assistant record's `attributionSkill` names it, so built-in commands such as `/clear` are not.
  - The outcome is `interrupted`, `denied` (`toolDenialKind`), `error` (`is_error`) or `success`, in that order. `userModified` counts as a correction. A new span of a skill after one that did not succeed counts as a retry.
- **Public boundary**:
  - Only per-skill aggregates for `isakhauge-skills:*`, at day granularity, and Eval results may reach the repo, PR bodies or issues.
  - Session ids, hashes, Fingerprints, paths, project and branch names, and other plugins' skill names never leave the Store.
  - Suggestion paraphrases leave it only after a human review.
- **Named queries** (`harness store query <name> [--public] [--json]`; thresholds in config `improvement`):
  - `weak-skills`: error, denial, interrupt, correction and retry rates above `weakRateMultiple` x the Collection median, plus token and duration outliers, over 30 days. A median of 0 is floored at one event in `weakMinInvocations`.
  - `unused-skills`: the Collection's own registered skills with zero Invocations in 60 days.
  - `merge-candidates`: skill pairs invoked in the same session in most of their sessions (`mergeCoInvocationShare` of the less-used skill's sessions, each with `mergeMinSpans` spans).
  - `missed-trigger-hotspots`: skills with `missedTriggerMin` or more judged misses in the window, with the count still unjudged.
  - `uncovered-workflows`: the top patterns by session support.
- **Public boundary in code**: `--public` keeps only the Collection's own per-skill aggregates, with whitelisted fields, and refuses `uncovered-workflows`. A last check refuses output that holds any session id, hash, Fingerprint or other skill name from the Store.
- **Nightly pass** (`harness store nightly [--no-judge]`): the SessionEnd hook imports the session. If the last nightly pass is more than 24 hours old, the hook also starts one in the background. A pass runs these steps:
  - It refreshes `skill_registry` from the installed plugins, `~/.claude/skills` and this repo's plugin.
  - It runs the rollups into `skill_metrics_daily`.
  - It runs the missed-trigger audit. It reads the transcripts in memory and takes each prompt whose turn started no skill. FTS5 BM25 ranks the Collection's own skills, and the best one is a candidate when it shares two or more content words with the prompt. A judge (`claude -p` on `storeJudgeModel`, with no tools and no saved session) reads the unjudged candidates, newest first. It stops at the `budgetUsd.storeJudge` cap ($1) and reports how many it left unjudged. A later pass judges them while the transcript still exists.
  - It runs the workflow mining. It takes contiguous tool patterns of 3 to 6 steps outside every span. Repeats of one tool collapse to one step, and a pattern needs `suggestion.minSessions`, `minDays` and `minProjects`. A sub-pattern with the same support as a longer one is dropped.
  - It runs the named queries.
  - It runs the token recalibration: `count_tokens` on the Collection's own `SKILL.md` files, when `ANTHROPIC_API_KEY` is set. The measured value goes to the Store and the report. A human copies it into config, so the pass edits no tracked file.
  - Harness runs set `SKILLS_HARNESS_NO_HOOK`, so their own sessions start no hook work.

## 10. Improvement Loop

Source: [Decide the Improvement Loop](https://github.com/isakhauge/skills/issues/18).

- **Detect**: the nightly pass runs the named queries, which cost nothing, and queues Findings in the `proposals` table. A confirmed regression from CI (an imported Eval `report.json`) joins the same queue, and so do size and prose-metric lint warnings (`SIZE-*`, `LANG-004`). `harness improve` runs the same free detection first. A queue row has the kind, the query, the threshold, the value, its gap over the threshold, public evidence and the `SKILL.md` content hash. Its status is `queued`, `proposed`, `merged`, `rejected` or `failed`.
- **Fix**: `harness improve` runs by hand, under the $1 local cap.
  - It first syncs open proposals with `gh pr view`: a merged PR is done, and a PR closed without a merge is rejected.
  - It takes Findings in priority order and runs each fix headlessly in a git worktree on a branch `improve/<skill>-<kind>-<hash>`. A fix runs either as `claude -p` typing the User-invoked skill, or as a Harness fix prompt (description optimization, compress-then-verify). The prompt tells the skill that the run is headless, so it asks no question and runs no paid Eval: the loop runs the gate itself. The gate's Evals use `harness eval --cap` with what is left of the cap.
  - A draft PR labeled `improvement` opens only when the fix passes its gate. A fix that changes no file fails.

### 10.1 Thresholds

The thresholds are config values, and they apply to `isakhauge-skills:*` skills only.

| Finding | Threshold |
|---|---|
| weak | a rate (error, denial, interrupt, correction or retry) at 2x or more of the Collection median, with at least 10 Invocations in 30 days |
| unused | 0 Invocations in 60 days, for a skill older than 60 days |
| merge candidate | a pair co-invoked in 70% or more of either skill's spans, with at least 10 spans |
| missed trigger | 3 or more judge-confirmed misses in 30 days |
| confirmed regression | a Verdict of confirmed (section 8.8) |

### 10.2 Fix map

| Finding | Fix | Made by | Gate |
|---|---|---|---|
| confirmed regression | refine | `authoring-refine-skill` | the Verdict is back to no regression |
| missed trigger | description optimization | Harness command | Pareto gate: own trigger rate goes up, Collection collisions do not |
| weak | refine | `authoring-refine-skill` | lint is clean and the Verdict does not regress |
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
- **Gate**: the lint result, plus the Baseline and the Verdict before and after.
- **Cost**: the USD spent.
- **Footer**: the suppression key (skill, kind, short content hash).

The uncovered-workflows query feeds the Skill Suggestion pipeline, not this loop.

## 11. Skill Suggestion pipeline

Source: [Decide the Skill Suggestion pipeline](https://github.com/isakhauge/skills/issues/19).

### 11.1 Sources

Every source writes to `suggestion_candidates`. Taxonomy Gaps are the pipeline's output, not a source.

| Source | How it produces candidates |
|---|---|
| Store | An uncovered workflow is a mined pattern with support in 5 or more sessions, on 3 or more days, across 2 or more hashed projects, so one project's work never counts alone. A judge-confirmed missed trigger that no own skill fits is also a candidate. If an own skill fits, it is an Improvement Loop Finding instead. |
| External collections | A weekly job, next to the spec-drift watcher, reads only the name, description and URL of each skill in the configured public collections. It matches them against the Taxonomy with the collision check. A skill with no match becomes a candidate. The Store keeps the URL and our own paraphrase, never their body text. |
| Idea inbox | `harness suggest add`, also available as the MCP tool `suggest_add`, writes a candidate with source `manual`. The idea is the user's own text, so the Store keeps it. |

- The audit judges only own skills, so a judge-confirmed miss is always an Improvement Loop Finding today.
- The external scan is `harness suggest scan`. The weekly workflow `.github/workflows/external-collections.yml` runs it with `--out external-skills.json` and uploads the file as an artifact. `harness store import <dir>` brings that file into the local Store. It keeps each skill's name and URL, the trigger terms and a Fingerprint of its description, and never the description or body text.

### 11.2 Dedupe and ranking

- **Dedupe**: candidates merge when their Fingerprints are within 3 bits, or when they share 2 or more trigger terms (workflow candidates merge by Fingerprint only). A candidate that collides with an existing own skill goes to the Improvement Loop: it is kept with status `improvement` and the skill's name, and `harness suggest` lists it for `authoring-refine-skill`.
- **Ranking**: score = sessions of support × recency decay (30-day half-life) × a boost per distinct source. Manual ideas rank as if they had the median support.

### 11.3 Review

- Review is private and local, in `harness suggest`.
- Each candidate shows its source, its evidence counts, the proposed Domain and name from the Taxonomy, and the collision result.
- The actions are `harness suggest accept <id> --name <domain-verb-object> --text "<deliverable>" [--purpose "<new Domain purpose>"]`, `reject <id> --reason "<why>"` and `defer <id> [--days n]` (14 days by default).
- `harness suggest` also lists open Gaps, ranked by Store evidence.
- Only text the user approves leaves the Store.

### 11.4 Accept

- Accepting checks the scope bar in code first (section 11.5; the third reason checks the local denylist). Then it writes a planned capability with the approved one-line paraphrase to `taxonomy.yaml`, which creates a Gap.
- `authoring-scope-skill` starts from that Gap.
- A candidate that fits no Domain adds a planned Domain and its Glossary term.

### 11.5 Scope bar

Reject a candidate when any of these is true:

1. No Domain fits, and the candidate does not earn a new one.
2. An existing own skill already covers it.
3. It is tied to one employer, product or private system.
4. It cannot be named with one verb and one deliverable.

**Rejection memory**: the Store keeps the cluster key, the reason and the support at rejection. The candidate stays suppressed until its support doubles. A rejected candidate never leaves the Store.

## 12. The authoring Domain

Source: [Decide the authoring Domain's skills](https://github.com/isakhauge/skills/issues/17).

### 12.1 Skills

| Skill | Deliverable |
|---|---|
| `authoring` (Front Door) | routing only |
| `authoring-scope-skill` | a Skill Brief, plus `evals/trigger` and `evals/quality` cases |
| `authoring-draft-skill` | the full skill folder, written from a Skill Brief |
| `authoring-check-skill` | a check report: Linter findings, the Verdict against the Baseline, and the fix order |
| `authoring-refine-skill` | a revised skill whose Verdict does not regress |
| `authoring-reshape-skills` | a new skill set from a split or merge |
| `authoring-retire-skill` | a deprecated skill with a redirect to its successor |

**Propose** is not an authoring skill: it is the intake of the Skill Suggestion pipeline (section 11).

### 12.2 Composition

- Every authoring skill is User-invoked.
- Each skill calls the Harness MCP tools (lint, eval, store, `standard_rule`) directly. No skill loads another.
- Shared procedure goes in a Shared File.
- Each skill ends by naming the next skill to run.
- The Domain is repo-bound because the Harness is repo-only, so it has `export: false` and no Portable Export.

### 12.3 Behavior

- **scope**:
  - Runs the collision check first.
  - Writes `skills/<name>/` with the Skill Brief and the evals before any body exists (eval-first). Trigger evals hold positive cases, and near-miss negatives drawn from sibling skills.
  - Adds the capability to `taxonomy.yaml`, which closes a Gap.
  - When the capability has Prior Art, it states what the own skill does better.
- **Skill Brief form**:
  - A Skill Brief is a `SKILL.md` with full frontmatter and a body that holds only the deliverable line. It has `metadata.status: scoped` and version 0.1.0.
  - The Linter warns on the empty body and does not fail it.
- **draft**: writes the body from the Skill Brief, and adds any new terms to GLOSSARY.md in the same change.
- **check**:
  - Always runs the free Linter.
  - Runs paid Evals only when lint is clean, and only after it shows the cost estimate (`harness eval <name> --estimate`) and the user agrees (local cap: $1).
  - Never edits the skill.
- **refine**:
  - Takes a check report, an Improvement Proposal or the user's feedback as input.
  - Edits the skill, then runs check. It is done when lint is clean and the Verdict does not regress.
  - Adds new terms to GLOSSARY.md, and sets a `migrating` skill to `active` once it is lint-clean.
  - Never edits the Baseline.
- **reshape**:
  - Fires on the split and merge triggers (section 4).
  - The union of the old skills' trigger evals must route correctly on the new set.
  - The Front Door and the `metadata.requires` references update in the same change.
  - Versions carry forward as section 13 describes.
- **retire**: carries out the lifecycle rules (section 13), updates the Front Door, and leaves a redirect to the successor.

### 12.4 Front Door routing

| Situation | Skill |
|---|---|
| a new idea, or an accepted Skill Suggestion (Gap) | `authoring-scope-skill` |
| a Skill Brief | `authoring-draft-skill` |
| "is it good?" | `authoring-check-skill` |
| a check report, an Improvement Proposal or feedback | `authoring-refine-skill` |
| overlap or bloat (a split or merge trigger) | `authoring-reshape-skills` |
| a skill that is no longer needed | `authoring-retire-skill` |

**Dogfooding**: Authoring Skills get no exemption from the Linter or Evals.

## 13. Lifecycle: versions, releases, retirement

Source: [Decide the skill lifecycle policy](https://github.com/isakhauge/skills/issues/20), [ADR 0005](adr/0005-per-skill-semver-without-per-skill-pinning.md).

### 13.1 Versions

- Each skill carries `metadata.version` (SemVer), even though users install the whole plugin.
- The plugin has its own SemVer, bumped by the largest skill bump in a Release. A new or removed skill makes it at least MINOR.
- A Domain's Portable Export takes the plugin version.
- Git tags exist only for the plugin (`v0.2.0`).

| Bump | When |
|---|---|
| MAJOR | the deliverable, name, invocation mode, a required input or the Output Register changes |
| MINOR | a new capability within the same deliverable, a new reference or script, or wider triggers |
| PATCH | wording, compression, description tuning that keeps the triggers, or a fix |

The Harness reads the diff (frontmatter and file changes) and the Conventional Commit type, and sets the minimum bump. A human may raise the bump, never lower it.

**Commits**: Conventional Commits, with the skill name as scope (for example `feat(authoring-draft-skill): …`).

**First versions**: a skill starts at 0.1.0. It reaches 1.0.0 in the first Release after its Evals pass and its first Baseline is recorded. When it has Prior Art, it must also not lose the head-to-head Eval.

### 13.2 Releases

1. `harness release` opens a Release PR. It computes the bumps, then writes `metadata.version` in every changed `SKILL.md`, the version in `plugin.json` and `marketplace.json`, and a new `CHANGELOG.md` section.
2. The same PR re-records the judged Baseline of each skill in the Release whose Verdict is "no regression".
3. A confirmed regression blocks the Release PR. It stays blocked until the skill is refined, or until a human writes an override reason into `CHANGELOG.md`.
4. A skill with status `scoped` or `migrating` does not ship in a Release.
5. Merging the PR tags the plugin and publishes one GitHub Release, which copies the changelog section and attaches the Portable Export zips.

**Running it**: `harness release --dry-run` prints the plan, its blocks and the new changelog section, and changes nothing. `harness release` needs a clean working tree. It writes the Release on a `release/vX.Y.Z` branch, lints it, commits `release: vX.Y.Z`, pushes and opens the PR.

- `--report <file>` reads an Eval report. Its Verdicts decide which judged Baselines are re-recorded and which regressions block. A partial report, cut short by the cost cap, is refused.
- `--raise <skill>=<level>` raises one skill's bump.
- The override line for a confirmed regression is `- Override <skill>: <reason>`, under `## Unreleased`. The Release moves the `## Unreleased` lines into the new section's Notes.
- A Front Door that routes to a removed skill drops the route, which is a PATCH bump.
- The first Release has no tag to compare with: it keeps every version as it is.
- `.github/workflows/release.yml` runs when a push to `main` changes `plugin.json` or `CHANGELOG.md`. A first Release keeps its version, so it changes only `CHANGELOG.md`. If the version has no tag, it tags the commit and publishes the GitHub Release.

**Linter**: a rule fails any version mismatch across `SKILL.md`, `plugin.json`, `marketplace.json` and `CHANGELOG.md`.

**Changelog**: one root `CHANGELOG.md`, with one section per Release. Entries are grouped by skill and show old → new version, and each section has a Standard part. The skill folder layout stays closed.

### 13.3 Status

| Status | Meaning |
|---|---|
| `scoped` | a Skill Brief: the body holds only the deliverable |
| `migrating` | an imported skill with a full body that is not yet lint-clean |
| `active` | shipped and lint-clean |
| `deprecated` | still shipped with a `metadata.successor`; removed in the next Release |

### 13.4 Retirement

1. **Deprecate**: the description starts with "Deprecated: use `<successor>`", and the Front Door routes to the successor.
2. **Remove**: after one plugin Release, the next Release PR deletes the skill's folder.
3. **Keep a record**: the Taxonomy capability keeps a `retired` entry with its successor, or `none`, and the Front Door drops the skill.

**Triggers**: an unused Finding, through `authoring-retire-skill`; a reshape, which deprecates its parent skills; or a human, by hand. A human always merges, and a Finding never retires a skill on its own.

**Reshape versions**:

- Each new skill from a split or merge starts at the highest parent version with a MAJOR bump (for example 1.4.2 → 2.0.0).
- The parent skills become `deprecated`, with their `successor` set.
- `CHANGELOG.md` records the lineage.

## 14. Migration, imports and privacy

Source: [Decide the migration path for existing and imported skills](https://github.com/isakhauge/skills/issues/23).

- **`example-skill`**: deleted in the first Harness PR. Its role as a template passes to `authoring-scope-skill` and to the Standard's generated examples.
- **The user's own skills**: `harness import <path>` copies the folder in with `metadata.status: migrating` at 0.1.0. `authoring-refine-skill` brings it to the Standard and sets it to `active`.
  - `--name <name>` renames the skill, and `--domain <id>` sets `metadata.domain`. Other frontmatter keys and `metadata` values are kept, as strings, for the refine step to sort out.
  - Dot folders such as `.git` are not copied. A binary file is refused, because the privacy rules cannot read it.
  - `--dry-run` runs every check and copies nothing.
- **Outside skills**: their text is never copied. `authoring-scope-skill` starts from the Gap and links the outside skill as Prior Art.
- **Grace**: there is no allowlist file.
  - A `migrating` skill gets warnings, not errors, for body and size rules. Frontmatter, naming and privacy rules stay errors.
  - The only other grace is the warn-first rollout of new rules (section 7).
- **Credit**:
  - Since no outside text is copied, no license notice is needed. The Prior Art URL in `taxonomy.yaml` is the credit, and the README lists the collections the Collection learned from.
  - An imported skill of the user's own needs no credit.
- **Privacy rule**: a Linter error in every status.
  - **Locally**, it checks every file against a denylist in `~/.skills-harness/denylist.txt` (one term per line; `SKILLS_HARNESS_DENYLIST` overrides the path). That file is never committed, so the names it guards never appear in the repo. A finding cites the denylist line, never the term.
  - **On import**, `harness import` runs the rule before it copies anything, and refuses any hit.
  - **In CI**, the rule runs a committed generic pattern set only (email addresses, internal hostnames). Placeholder domains (`example.com`) and GitHub no-reply addresses are allowed. Locally, the generic set runs too.

## 15. Bootstrap order

These steps are decided in [Decide the authoring Domain's skills](https://github.com/isakhauge/skills/issues/17). Build them in this order:

1. Build the Linter and its rule registry with fixtures (section 8.3).
2. Write `authoring-scope-skill` and `authoring-draft-skill` by hand against the Standard.
3. Build `authoring-check-skill`.
4. Use scope and draft to rebuild scope and draft themselves.
5. Use scope and draft to write `authoring-refine-skill`, `authoring-reshape-skills`, `authoring-retire-skill` and the `authoring` Front Door.
6. Activate the `language` Domain next (section 5.4).

The first Harness PR also deletes `example-skill`.

## 16. Open details for the build

These details are small. Settle each one in the build, and change no decision to do it:

- **Areas of the Standard**: the list in section 7 is an example. The final area set follows the rule id prefixes in the registry.

## 17. Sources

**Decision tickets**: all are closed, and each resolution comment holds the full detail.

- [Decide skill anatomy and frontmatter rules](https://github.com/isakhauge/skills/issues/9)
- [Decide size, atomicity and reuse rules](https://github.com/isakhauge/skills/issues/10)
- [Decide naming grammar and domain taxonomy](https://github.com/isakhauge/skills/issues/11)
- [Decide the language and style rules](https://github.com/isakhauge/skills/issues/12)
- [Decide harness architecture](https://github.com/isakhauge/skills/issues/13)
- [Decide Store schema and data capture](https://github.com/isakhauge/skills/issues/14)
- [Decide the authoring Domain's skills](https://github.com/isakhauge/skills/issues/17)
- [Decide the Improvement Loop](https://github.com/isakhauge/skills/issues/18)
- [Decide the Skill Suggestion pipeline](https://github.com/isakhauge/skills/issues/19)
- [Decide the skill lifecycle policy](https://github.com/isakhauge/skills/issues/20)
- [Decide the seed capabilities of the planned Domains](https://github.com/isakhauge/skills/issues/21)
- [Decide the Skill Standard document form](https://github.com/isakhauge/skills/issues/22)
- [Decide the migration path for existing and imported skills](https://github.com/isakhauge/skills/issues/23)

**ADRs**: [0001](adr/0001-source-skills-with-portable-export.md), [0002](adr/0002-domain-is-the-export-unit.md), [0003](adr/0003-repo-only-harness-wrapping-plugin-eval.md), [0004](adr/0004-content-free-store-fed-by-transcript-import.md), [0005](adr/0005-per-skill-semver-without-per-skill-pinning.md), [0006](adr/0006-plugin-lives-in-a-subfolder.md).

**Research**: the findings are on `research/*` branches, which are never merged. Start with the [research synthesis](https://github.com/isakhauge/skills/blob/research/deep-dive-synthesis/docs/research/deep-dive-synthesis.md), which ranks the ideas and routes them to the tickets above.
