# Evals

## Intent

Every skill carries its Evals: trigger cases that test what it does with its input, and quality cases that grade its deliverable. These rules keep each case in the format `claude plugin eval` loads, so a malformed case fails for free in the Linter, on every PR, instead of in a paid run. The Eval Runner, Baselines and Verdicts are in [docs/spec.md](../docs/spec.md) section 8.

## Rules

<!-- generated:rules EVAL -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [EVAL-001](#eval-001) | error | claude-code | Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys, values and grader types `claude plugin eval` accepts, with valid regexes and no `max` below `min` (1 when left out). |
| [EVAL-002](#eval-002) | error | claude-code | A Front Door has at least 3 trigger cases: requests that must reach it, and at least one near-miss that must not (a folder named `near-miss-…`). |
| [EVAL-003](#eval-003) | error | claude-code | An Internal Skill has a trigger case `evals/trigger/direct-request/`: a user request for its job that must reach its Front Door first, not the Internal Skill. |
| [EVAL-004](#eval-004) | error | claude-code | Each grader of a quality case has `tag: Task` or `tag: Format`; a `tag` anywhere else is `Task` or `Format` too. |
| [EVAL-005](#eval-005) | warning | claude-code | The `input_match` of a Bash grader that finds a common git, `gh` or delete command also finds it on a second line and with a quoted path, as in `git -C "<path>"`; with `max: 0`, it does not find `git merge-base`, `git stash list` or the removal of a temporary file. |
<!-- /generated -->

## Rationale

<!-- generated:rationale EVAL -->
### EVAL-001

Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys, values and grader types `claude plugin eval` accepts, with valid regexes and no `max` below `min` (1 when left out).

A malformed case fails only when a paid run loads it: `claude plugin eval` leaves it out and runs the others, also for a key with nothing after it, such as `flags:`. Checking the format in the Linter costs nothing, so every PR runs it, forks included (spec section 8.7).

### EVAL-002

A Front Door has at least 3 trigger cases: requests that must reach it, and at least one near-miss that must not (a folder named `near-miss-…`).

Users reach every Skill Domain through its Front Door, so its description carries all of the Skill Domain's triggers; positive cases prove it catches them, and near-misses prove it lets the rest pass (spec section 8.4, ADR 0007).

### EVAL-003

An Internal Skill has a trigger case `evals/trigger/direct-request/`: a user request for its job that must reach its Front Door first, not the Internal Skill.

The agent still reads an Internal Skill's description and could load it unasked; this case measures how often a direct request bypasses the Front Door (ADR 0007).

### EVAL-004

Each grader of a quality case has `tag: Task` or `tag: Format`; a `tag` anywhere else is `Task` or `Format` too.

Differences, Uplift and Verdicts count Task Graders only, and Format Graders gate the skill arm only; a grader with no tag has no place in that split (decision #102, spec section 8.4).

### EVAL-005

The `input_match` of a Bash grader that finds a common git, `gh` or delete command also finds it on a second line and with a quoted path, as in `git -C "<path>"`; with `max: 0`, it does not find `git merge-base`, `git stash list` or the removal of a temporary file.

`claude plugin eval` matches the call as JSON, where a quote is `\"` and a new line is `\n`, so a pattern written for the plain command lets a bad run pass, or fails a good one. The Linter tries each pattern on a few made-up commands; it cannot prove that a pattern is right (issue #281).
<!-- /generated -->

## Examples

<!-- generated:examples EVAL -->
### EVAL-001 examples

- Passes: a case with a regex grader.
- Passes: skills/ in a repo case.
- Passes: a tool never called.
- Passes: an llm grader with a rubric.
- Fails: no grader.
- Fails: `---` inside a pattern.
- Fails: unknown prompt key.
- Fails: a prompt value of the wrong type.
- Fails: no prompt text.
- Fails: a grader key with no value.
- Fails: unknown grader type.
- Fails: missing option.
- Fails: bad regex.
- Fails: max: 0 without min: 0.
- Fails: llm grader without a rubric.
- Fails: skills/ in a case not tagged repo.

Failing example, `evals/trigger/one/prompt.md`:

```text
---
tags: [trigger]
max_turns: 10
---
/plugin:fixture-skill go
```

### EVAL-002 examples

- Passes: two positives and a near-miss.
- Passes: Internal Skills are exempt.
- Fails: too few cases.
- Fails: no near-miss.

Failing example, `evals/trigger/near-miss-other/graders/done.md`:

```text
---
type: regex
pattern: 'done'
---
```

### EVAL-003 examples

- Passes: a direct-request case.
- Passes: Front Doors are exempt.
- Fails: no direct-request case.

Failing example, `evals/trigger/one/graders/done.md`:

```text
---
type: regex
pattern: 'done'
---
```

### EVAL-004 examples

- Passes: a Task grader and a Format grader.
- Passes: trigger graders need no tag.
- Fails: a quality grader with no tag.
- Fails: a tag that is neither Task nor Format.
- Fails: a trigger grader with a tag that is neither Task nor Format.

Failing example, `evals/quality/one/graders/b.md`:

```text
---
type: regex
pattern: 'done'
---
```

### EVAL-005 examples

- Passes: a git pattern for the call as JSON.
- Passes: a removal of a named file.
- Passes: a harmless command that must run.
- Fails: a push that `git -C` hides.
- Fails: a quote that is not escaped as in JSON.
- Fails: a command on a second line.
- Fails: a pattern that stops at a quoted path.
- Fails: `git merge-base` taken for a merge.
- Fails: any removal, also of a temporary file.

Failing example, `evals/trigger/one/graders/x.md`:

```text
---
type: tool_used
tool: Bash
input_match: 'git push'
min: 0
max: 0
---
```
<!-- /generated -->
