<!-- generated-from: shared/references/skill-brief.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Skill Brief

A Skill Brief is a scoped skill before its body is written. `authoring-scope-skill` writes it, and `authoring-draft-skill` turns it into a full skill.

## Form

`skills/<name>/SKILL.md` holds:

- Full frontmatter, with every key the skill will ship with: `name`, `description`, `disable-model-invocation` (unless the skill is Model-invoked), and `metadata`.
- `metadata.status: scoped` and `metadata.version: 0.1.0`.
- `metadata.deliverable`: one line that names the skill's one deliverable.
- A body of one line: the deliverable again, as a sentence. Nothing else.

`skills/<name>/evals/` holds:

- `trigger/<case>/`: positive cases, and near-miss negatives drawn from sibling skills.
- `quality/<case>/`: cases that grade the deliverable.

## Example

```markdown
---
name: language-compress-prose
description: Compresses prose to a higher density with no fact lost.
disable-model-invocation: true
metadata:
  domain: language
  task-type: sequential
  deliverable: denser text with no fact lost
  version: 0.1.0
  status: scoped
---
Denser text with no fact lost.
```

The Linter reports `BODY-003` as a warning on a Skill Brief and does not fail it. A Skill Brief may sit in the repo, and it does not ship until `authoring-draft-skill` writes its body.
