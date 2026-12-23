<!-- generated-from: shared/references/skill-brief.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Skill Brief

A Skill Brief is a scoped skill before its body is written. The scope step of the skill lifecycle writes it, and the draft step turns it into a full skill.

## Form

`plugins/lucid/skills/<name>/SKILL.md` holds:

- Full frontmatter, with every key the skill will ship with: `name`, `description`, `user-invocable: false` for an Internal Skill, and `metadata`. A Front Door sets none of `disable-model-invocation`, `user-invocable` or `context: fork`.
- A description in the form its kind needs. An Internal Skill's follows `FM-009`, as in the example below, with a what-clause of its verb and its object, about 20 characters. A Front Door's follows `FM-006`: its Identity Hook and a definition of intent, then "Use when …", at most 300 characters.
- `metadata.status: scoped` and `metadata.version: 0.1.0`.
- `metadata.deliverable`: one line that names the skill's one deliverable.
- A body of one line: the deliverable again, as a sentence. An Internal Skill's line then gives its planned routing row, as `Planned row: <Situation> | <Expect back> | <Next step>.` Nothing else: `META-006` fails a Skill Brief whose body has a second line.

An Internal Skill's home is the Front Door that its name starts with, written `<door>` below. `layers.yaml` says which Skill Domain that one belongs to, as its id or under its `doors`; no key repeats either. A Skill Brief has no row in its Front Door's routing table and no entry in its `metadata.requires`: the draft step adds both from the planned row when the skill goes `active`.

The evals:

- `plugins/lucid/skills/<door>/evals/trigger/<verb>-<case>/`: requests that the Front Door must Delegate to the skill. A `near-miss-<case>/` is a request typed without a slash command that must not reach the Front Door.
- `plugins/lucid/skills/<name>/evals/trigger/direct-request/`: a request for the skill's job that must reach the Front Door first.
- `plugins/lucid/skills/<name>/evals/quality/<case>/`: cases that grade the deliverable, each started with `/lucid:<door>`.

## Example

An Internal Skill whose home is the Front Door of the language Skill Domain:

```markdown
---
name: language-compress-prose
description: Compresses prose. Internal to lucid:<door>.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: denser text with no fact lost
  version: 0.1.0
  status: scoped
---
Denser text with no fact lost. Planned row: wordy text to shorten | denser text with no fact lost | none.
```

The Linter reports `BODY-003` as a warning on a Skill Brief and does not fail it. A Skill Brief may sit in the repo, and it does not ship until the draft step writes its body.
