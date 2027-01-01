# Skill Brief

A Skill Brief is a scoped skill before its body is written. The scope step writes it, and the draft step turns it into the full skill.

## Two kinds of skill

- A **Front Door** is a folder that an agent finds by its description: `plugins/lucid/skills/<door>/SKILL.md`.
- An **Internal Skill** is a file that only its Front Door sends requests to: `plugins/lucid/skills/<door>/references/<door>-<verb>-<object>.md`. Its name starts with its home, the Front Door.

Neither holds anything that only one agent or model understands.

## Form

An Internal Skill has no frontmatter:

```markdown
# language-compress-prose

Compresses prose.

Skill Brief.

- Deliverable: denser text with no fact lost
- Task Type: sequential
- Planned row: wordy text to shorten | denser text with no fact lost | none
- Example requests:
  - Make this email shorter.
  - Compress docs/guide.md, and keep every fact.
  - This paragraph is too long.
- Near miss: Translate this email. It belongs to no row.
```

- The second line is a what-clause that starts with the name's verb.
- The Task Type is `sequential`, `judgment` or `mixed`, and shapes the Moves of the body.
- The planned row holds the Situation, what to expect back and the next step.
- There are at least three example requests, in the words of a user, and one near miss: a request close to the job that must go elsewhere.

A Front Door has frontmatter with `name`, `description` and, when it runs scripts, `compatibility`. Its description opens with its Identity Hook and a definition of intent, then "Use when …", at most 300 characters. Its body holds the same list without a planned row.

`bun run skills check` warns about a Skill Brief, and the draft step has to remove that warning before a release.
