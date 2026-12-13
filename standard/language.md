# Language and style

## Intent

Skills are written in a dense imperative register with no shouted emphasis, no filler and American spelling. These rules catch what a deterministic check can see. Prose metrics and negation patterns are warnings that route to an Eval.

## Rules

<!-- generated:rules LANG -->
| Id | Severity | Profiles | Statement |
|---|---|---|---|
| [LANG-001](#lang-001) | error | claude-code | No ALL-CAPS or bold MUST, CRITICAL, ALWAYS, NEVER or IMPORTANT, in the description or any markdown file. A lowercase "never" in a guardrail is allowed. |
| [LANG-002](#lang-002) | error | claude-code | No filler phrases: "please", "make sure to", "make sure that", "be sure to", "it is important to", "it is important that", "it's important to", "basically", "simply", "in order to", "note that", "keep in mind that", "feel free to". |
| [LANG-003](#lang-003) | warning | claude-code | A negative instruction carries at most one qualifying clause, and no two steps make exceptions for each other in a cycle. Steer by the positive target. |
| [LANG-004](#lang-004) | warning | claude-code | A skill's hedges, passive voice, nominalizations, sentence length and noun stacks stay within `prose.factor` times the Collection's median, once the Collection holds `prose.minSkills` skills. |
| [LANG-005](#lang-005) | warning | claude-code | Prose uses American spelling. |
<!-- /generated -->

## Rationale

<!-- generated:rationale LANG -->
### LANG-001

No ALL-CAPS or bold MUST, CRITICAL, ALWAYS, NEVER or IMPORTANT, in the description or any markdown file. A lowercase "never" in a guardrail is allowed.

Current models follow plain instructions; shouted emphasis makes them overapply a rule and crowds out the rest (spec section 6).

A warning, not an error, for a skill with status `migrating`.

### LANG-002

No filler phrases: "please", "make sure to", "make sure that", "be sure to", "it is important to", "it is important that", "it's important to", "basically", "simply", "in order to", "note that", "keep in mind that", "feel free to".

Filler spends tokens and dilutes the instruction around it; deleting it changes nothing (spec section 6).

A warning, not an error, for a skill with status `migrating`.

### LANG-003

A negative instruction carries at most one qualifying clause, and no two steps make exceptions for each other in a cycle. Steer by the positive target.

A prohibition with stacked conditions, or exceptions that point at each other, is hard for a model to apply; a flagged rule goes to a reorder Eval (spec section 6).

### LANG-004

A skill's hedges, passive voice, nominalizations, sentence length and noun stacks stay within `prose.factor` times the Collection's median, once the Collection holds `prose.minSkills` skills.

Prose quality is relative: the Collection's own median is the baseline, and an outlier goes to an Eval rather than failing the build (spec section 6).

### LANG-005

Prose uses American spelling.

One spelling keeps terms searchable and matches the Glossary (spec section 6).
<!-- /generated -->

## Examples

<!-- generated:examples LANG -->
### LANG-001 examples

- Passes: lowercase never in a guardrail.
- Passes: emphasis word in code.
- Passes: bold span that does not open with the word.
- Fails: ALL-CAPS in the body.
- Fails: bold in a reference.
- Fails: ALL-CAPS in the description.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. You MUST run the tests.
```

### LANG-002 examples

- Passes: dense imperative.
- Fails: please.
- Fails: in order to, across a line break.
- Fails: make sure to, in a reference.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Please run the tests.
```

### LANG-003 examples

- Passes: guardrail with its positive target.
- Passes: one qualifier.
- Passes: one-way exception.
- Fails: two qualifying clauses.
- Fails: cyclic exceptions.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Do not merge unless the checks pass, except when the change is docs only.
```

### LANG-004 examples

- Passes: skills alike.
- Passes: too few skills for a baseline.
- Fails: one hedged, passive outlier.

Failing example, `skills/d-skill/SKILL.md`:

```text
---
name: "d-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. You might perhaps read the issue, which could possibly help.
2. It is probably useful if the test is maybe written first.
3. Generally the test should usually be run, as it seems likely to help.
```

### LANG-005 examples

- Passes: American spelling.
- Fails: -ise and -our.
- Fails: listed word, in a reference.

Failing example, `SKILL.md`:

```text
---
name: "fixture-skill"
description: "Drafts a fixture. Use when testing a rule, or when writing an example."
disable-model-invocation: true
metadata: {"domain":"authoring","task-type":"judgment","deliverable":"A fixture.","version":"0.1.0",…
---
1. Organise the colours.
```
<!-- /generated -->
