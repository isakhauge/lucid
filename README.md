# Isak Hauge Skills

Isak Hauge's collection of Claude Code skills, packaged as the `isakhauge-skills` plugin.

Every skill runs under the plugin's namespace, for example `isakhauge-skills:example-skill`. The namespace keeps the skills apart from Claude Code's built-in skills and from other plugins.

## Install

From a local checkout:

```
/plugin marketplace add C:/path/to/skills
/plugin install isakhauge-skills@isakhauge
```

## Layout

```
.claude-plugin/
  marketplace.json         the isakhauge marketplace, which lists this plugin
plugins/isakhauge-skills/  the plugin (the only part an install receives)
  .claude-plugin/
    plugin.json            plugin manifest
  skills/
    <skill-name>/
      SKILL.md             frontmatter and instructions
harness/                   repo-only tooling: Linter, Eval Runner, Store
docs/spec.md               the spec for the Collection and its Harness
```

## Add a skill

Follow the Skill Standard in [docs/spec.md](docs/spec.md). Once the `authoring` skills exist, start with `/isakhauge-skills:authoring`.

## Develop

Run the Harness with `bun run harness --help`, and its tests with `bun test harness`. Install Bun first.

## License

[MIT](LICENSE)
