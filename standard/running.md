# Running scripts

## Intent

A script of a skill starts in the folder of the user's project, and so does the hook of the Harness. These rules keep the code of that project from running before the script, where nobody agreed to it. A skill that may start its script without a question may start that one script, and nothing else.

## Rules

<!-- generated:rules RUN -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [RUN-001](#run-001) | error | claude-code, portable | Every command that starts a script with Bun, in a skill, a hook, a Shared File or the Harness, has the flag `--cwd=/` right after `bun`. The script gets the folders that it needs as full paths. |
| [RUN-002](#run-002) | warning | claude-code, portable | In `allowed-tools`, a Bash rule that starts a script has no `*` before the end of the path of that script, and none right after it. |
<!-- /generated -->

## Rationale

<!-- generated:rationale RUN -->
### RUN-001

Every command that starts a script with Bun, in a skill, a hook, a Shared File or the Harness, has the flag `--cwd=/` right after `bun`. The script gets the folders that it needs as full paths.

Bun first runs the code that a `bunfig.toml` in the working folder names, and reads its `.env`. A skill and a hook start in the folder of any project, so without the flag a project, or a prototype that wrote such a file, runs code that nobody agreed to.

### RUN-002

In `allowed-tools`, a Bash rule that starts a script has no `*` before the end of the path of that script, and none right after it.

A `*` stands for any text, so a rule with one before the path also allows other scripts and other flags, without a question to the user. A `*` that stands apart, after the path, is only for what the script itself is given.

Ships as a warning; becomes an error in 0.16.0.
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

### RUN-002 examples

- Passes: the full path, and a star for an argument.
- Passes: a program that is no script.
- Fails: a star for the path.
- Fails: a star for a part of the path.
- Fails: a star right after the path.
- Fails: a star and no script.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Internal to lucid:fixture."
user-invocable: false
metadata: {"task-type":"judgment","deliverable":"A fixture.","version":"0.1.0","status":"active"}
allowed-tools: "Bash(bun --cwd=/ *x.ts*)"
---
1. Write the fixture. Done when the file exists.
```
<!-- /generated -->
