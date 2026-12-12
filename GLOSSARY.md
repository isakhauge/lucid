# Skills Collection

The language of this repo: a collection of agent skills governed by a written standard, checked by a harness, and improved through a human-gated loop.

## Collection

**Skill**:
A folder with a `SKILL.md` (frontmatter plus instructions) that an agent loads on demand to do one job.
_Avoid_: Command, prompt, plugin

**Collection**:
The set of skills in this repo, shipped as the `isakhauge-skills` plugin.
_Avoid_: Library, pack, suite

**Authoring Skill**:
A skill whose job is the lifecycle of other skills: propose, scope, draft, lint, eval, refine, split, merge, deprecate.
_Avoid_: Meta-skill, skill-creator

**Model-invoked Skill**:
A skill whose description stays in the agent's context, so the agent or another skill can load it on its own.
_Avoid_: Auto skill, discoverable skill

**User-invoked Skill**:
A skill with `disable-model-invocation: true`: only a human typing its name loads it. The default.
_Avoid_: Manual skill, command

**Domain**:
An area of concern that groups skills. Every skill belongs to exactly one Domain, and each Domain has one Front Door.
_Avoid_: Category, bucket, area, group

**Front Door**:
The User-invoked router skill of a Domain: it names the Domain's skills and when to reach for each, and does no work itself.
_Avoid_: Index skill, hub, entry point

**Shared File**:
A reference, script or asset written once in `/shared` and vendored by the Harness as a committed copy into every skill that needs it.
_Avoid_: Common file, include, snippet

**Portable Export**:
The copy of a Domain the Harness generates for surfaces outside Claude Code: one skill whose `SKILL.md` is the Front Door and whose references hold the Domain's other skills, stripped to the six open-standard frontmatter keys.
_Avoid_: Build, dist, compiled skill

## Governance

**Skill Standard**:
The written rules every skill must meet: structure, frontmatter, size, scope, atomicity, naming, vocabulary, language and reuse.
_Avoid_: Guidelines, conventions, style guide

**Glossary**:
This file: the single source of meaning for terms used in skills and in the harness. A term listed under _Avoid_ is a banned alias.
_Avoid_: Dictionary, vocabulary list

**Profile**:
A named set of frontmatter rules the Linter checks a skill against: `claude-code` for source skills, `portable` for the Portable Export.
_Avoid_: Mode, target, schema

## Harness

**Harness**:
The Bun tooling that enforces the Skill Standard and feeds the Improvement Loop: Linter, Eval Runner and Store.
_Avoid_: Framework, toolkit

**Linter**:
The deterministic part of the Harness that checks a skill against the Skill Standard without calling a model.
_Avoid_: Validator, checker

**Eval**:
A model-run test of a skill's behaviour, such as whether it triggers when it should or whether its output meets a rubric.
_Avoid_: Benchmark, test case

**Store**:
The per-user SQLite database, outside the repo, that holds usage, eval and diagnostic data. Never committed.
_Avoid_: Telemetry DB, cache

## Improvement

**Improvement Loop**:
The cycle that finds weak skills from Store data, Eval failures and feedback, and turns them into Improvement Proposals.
_Avoid_: Self-healing, auto-tuning

**Improvement Proposal**:
A pull request that changes an existing skill. A human always merges it.
_Avoid_: Auto-fix, patch

**Skill Suggestion**:
A proposed new skill, drawn from session transcripts, taxonomy gaps, external collections or the idea inbox.
_Avoid_: Skill request, idea
