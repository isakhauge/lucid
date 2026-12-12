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

## Governance

**Skill Standard**:
The written rules every skill must meet: structure, frontmatter, size, scope, atomicity, naming, vocabulary, language and reuse.
_Avoid_: Guidelines, conventions, style guide

**Glossary**:
This file: the single source of meaning for terms used in skills and in the harness. A term listed under _Avoid_ is a banned alias.
_Avoid_: Dictionary, vocabulary list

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
