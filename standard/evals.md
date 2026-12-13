# Evals

## Intent

Every skill carries its Evals: trigger cases that test what it does with its input, and quality cases that grade its deliverable. These rules keep each case in the format `claude plugin eval` loads, so a malformed case fails for free in the Linter, on every PR, instead of in a paid run. The Eval Runner, Baselines and Verdicts are in [docs/spec.md](../docs/spec.md) section 8.

## Rules

<!-- generated:rules EVAL -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [EVAL-001](#eval-001) | error | claude-code | Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys and grader types `claude plugin eval` accepts, with valid regexes. |
| [EVAL-002](#eval-002) | error | claude-code | A skill with scripts and no `evals/quality/` case is a Script Skill: it has a test file `scripts/*.test.ts`, whose tests stand in for its quality cases. |
<!-- /generated -->

## Rationale

<!-- generated:rationale EVAL -->
### EVAL-001

Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys and grader types `claude plugin eval` accepts, with valid regexes.

A malformed case fails only when a paid run loads it. Checking the format in the Linter costs nothing, so every PR runs it, forks included (spec section 8.7).

### EVAL-002

A skill with scripts and no `evals/quality/` case is a Script Skill: it has a test file `scripts/*.test.ts`, whose tests stand in for its quality cases.

A Script Skill's body only runs its own script, so a model-run quality case would grade a deterministic program at a model's price. Its Bun tests check the same behavior for free, so the Linter asks for them instead (spec section 3.8).
<!-- /generated -->

## Examples

<!-- generated:examples EVAL -->
### EVAL-001 examples

- Passes: a case with a regex grader.
- Passes: skills/ in a repo case.
- Passes: an llm grader with a rubric.
- Fails: no grader.
- Fails: unknown prompt key.
- Fails: unknown grader type.
- Fails: missing option.
- Fails: bad regex.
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

- Passes: a quality case.
- Passes: no scripts.
- Passes: a Script Skill with a test.
- Fails: no quality case and no test.
- Fails: a test in a subfolder of scripts/.

Failing example, `scripts/run.ts`:

```text
export {};
```
<!-- /generated -->
