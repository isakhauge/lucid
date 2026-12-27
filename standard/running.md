# Running scripts

## Intent

A script of a skill starts in the folder of the user's project, and so does the hook of the Harness. These rules keep the code of that project from running before the script, where nobody agreed to it.

## Rules

<!-- generated:rules RUN -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [RUN-001](#run-001) | warning | claude-code, portable | Every command that starts a script with Bun, in a skill, a hook, a Shared File or the Harness, has the flag `--cwd=/` right after `bun`. The script gets the folders that it needs as full paths. |
<!-- /generated -->

## Rationale

<!-- generated:rationale RUN -->
### RUN-001

Every command that starts a script with Bun, in a skill, a hook, a Shared File or the Harness, has the flag `--cwd=/` right after `bun`. The script gets the folders that it needs as full paths.

Bun first runs the code that a `bunfig.toml` in the working folder names, and reads its `.env`. A skill and a hook start in the folder of any project, so without the flag a project, or a prototype that wrote such a file, runs code that nobody agreed to.

Ships as a warning; becomes an error in 0.15.0.
<!-- /generated -->

## Examples

<!-- generated:examples RUN -->
### RUN-001 examples

- Passes: a command in a skill.
- Passes: a script that starts another one.
- Passes: a command that runs a script of the project on purpose.
- Passes: a request in an Eval.
- Fails: a command in a skill.
- Fails: a script that starts another one.
- Fails: a hook of the Harness.
- Fails: the flag after the script, where Bun does not read it.

Failing example, `skills/a-skill/SKILL.md`:

```text
---
name: "a-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
---
1. Run it: `bun "${CLAUDE_SKILL_DIR}/scripts/x.ts"`. Done when it ends.
```
<!-- /generated -->
